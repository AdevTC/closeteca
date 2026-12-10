package com.closeteca.subjectcutout

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenter
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * What's in a photo with the background removed, done on the phone with ML Kit (Google Play
 * services). It's a quick preview while the server reads the photo; the garments' own cut-outs
 * still come from the server.
 */
class SubjectCutoutModule : Module() {
  private val worker = Executors.newSingleThreadExecutor()
  private var client: SubjectSegmenter? = null

  private val segmenter: SubjectSegmenter
    get() = client ?: SubjectSegmentation.getClient(
      SubjectSegmenterOptions.Builder().enableForegroundBitmap().build()
    ).also { client = it }

  override fun definition() = ModuleDefinition {
    Name("SubjectCutout")

    // Downloads the model through Play services if the phone doesn't have it yet. Resolves true
    // when it's already there.
    AsyncFunction("prepare") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(false)
      } else {
        val installer = ModuleInstall.getClient(context)
        installer.areModulesAvailable(segmenter)
          .addOnSuccessListener(worker) { response ->
            if (!response.areModulesAvailable()) requestModel(context)
            promise.resolve(response.areModulesAvailable())
          }
          .addOnFailureListener(worker) { promise.resolve(false) }
      }
    }

    AsyncFunction("cutOut") { uri: String, maxSide: Int, promise: Promise ->
      val context = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "Android isn't ready", null)
      val photo = decode(context, Uri.parse(uri), maxSide)
        ?: throw CodedException("ERR_DECODE", "Couldn't read the photo", null)
      segmenter.process(InputImage.fromBitmap(photo, 0))
        .addOnSuccessListener(worker) { result ->
          try {
            val foreground = result.foregroundBitmap
            val box = foreground?.let { opaqueBounds(it) }
            if (foreground == null || box == null) {
              promise.resolve(null)
              return@addOnSuccessListener
            }
            val cropped = Bitmap.createBitmap(foreground, box[0], box[1], box[2] - box[0], box[3] - box[1])
            val file = save(cropped)
            promise.resolve(
              mapOf(
                "uri" to Uri.fromFile(file).toString(),
                "width" to cropped.width,
                "height" to cropped.height,
              )
            )
          } catch (e: Exception) {
            promise.reject(CodedException("ERR_SAVE", e.message, e))
          }
        }
        .addOnFailureListener(worker) { e ->
          // The first time, the model may still be downloading: ask for it so the next scan has it.
          if (e is MlKitException && e.errorCode == MlKitException.UNAVAILABLE) requestModel(context)
          promise.reject(CodedException("ERR_SEGMENT", e.message, e))
        }
    }

    OnDestroy {
      client?.close()
      worker.shutdown()
    }
  }

  private fun requestModel(context: Context) {
    val request = ModuleInstallRequest.newBuilder().addApi(segmenter).build()
    ModuleInstall.getClient(context).installModules(request)
  }

  /** The photo upright and with its longest side at most [maxSide] px. */
  private fun decode(context: Context, uri: Uri, maxSide: Int): Bitmap? {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val bitmap = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null

    val orientation = resolver.openInputStream(uri)?.use {
      ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    } ?: ExifInterface.ORIENTATION_NORMAL
    val degrees = when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> 0f
    }
    val scale = min(1f, maxSide.toFloat() / max(bitmap.width, bitmap.height))
    if (degrees == 0f && scale == 1f) return bitmap
    val matrix = Matrix().apply {
      postScale(scale, scale)
      postRotate(degrees)
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  /** Left, top, right and bottom of what the segmenter kept, with a little margin; null if nothing. */
  private fun opaqueBounds(bitmap: Bitmap): IntArray? {
    val width = bitmap.width
    val height = bitmap.height
    val pixels = IntArray(width * height)
    bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
    var left = width
    var top = height
    var right = -1
    var bottom = -1
    for (y in 0 until height) {
      val row = y * width
      for (x in 0 until width) {
        if ((pixels[row + x] ushr 24) > 24) {
          if (x < left) left = x
          if (x > right) right = x
          if (y < top) top = y
          if (y > bottom) bottom = y
        }
      }
    }
    if (right < 0) return null
    val margin = (max(right - left, bottom - top) * 0.04f).roundToInt()
    return intArrayOf(
      max(0, left - margin),
      max(0, top - margin),
      min(width, right + 1 + margin),
      min(height, bottom + 1 + margin),
    )
  }

  /** Keeps only the latest preview: each scan replaces the previous one. */
  private fun save(bitmap: Bitmap): File {
    val dir = File(appContext.cacheDirectory, "subject-cutout").apply { mkdirs() }
    dir.listFiles()?.forEach { it.delete() }
    val file = File(dir, "${UUID.randomUUID()}.png")
    FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    return file
  }
}

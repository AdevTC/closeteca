import { luminance, shade, SILHOUETTE_OF, SILHOUETTES, type CategoryId, type Pattern } from '@closeteca/core';

interface Props {
  category: CategoryId;
  color: string;
  second?: string;
  pattern?: Pattern;
  className?: string;
  title?: string;
  /** Fixed pixel size (the share image needs one); otherwise CSS sizes it. */
  size?: number;
}

/** The app's garment illustration, as plain SVG for the web. */
export function Garment({ category, color, second, pattern = 'solid', className, title, size }: Props) {
  const kind = SILHOUETTE_OF[category];
  const shape = SILHOUETTES[kind];
  const light = luminance(color) > 0.45;
  const outline = shade(color, light ? -0.32 : 0.3);
  const detail = shade(color, light ? -0.2 : 0.22);
  const stripe = second ?? shade(color, light ? -0.45 : 0.55);
  const extraFill = kind === 'sneaker' ? '#EDEBE6' : kind === 'boot' || kind === 'loafer' ? '#2A2420' : shade(color, light ? -0.08 : 0.08);
  const clip = `clip-${category}-${color.slice(1)}`;

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      <defs>
        <clipPath id={clip}>
          <path d={shape.body} />
        </clipPath>
      </defs>
      {kind === 'hoodie' && shape.extra ? <path d={shape.extra} fill={shade(color, light ? -0.06 : 0.06)} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" /> : null}
      <path d={shape.body} fill={color} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" />
      <g clipPath={`url(#${clip})`}>
        {pattern === 'striped' && Array.from({ length: 13 }, (_, i) => <rect key={i} x={0} y={i * 8 + 2} width={100} height={3.2} fill={stripe} opacity={0.9} />)}
        {pattern === 'denim' &&
          Array.from({ length: 26 }, (_, i) => <line key={i} x1={i * 6 - 40} y1={0} x2={i * 6} y2={100} stroke={shade(color, 0.12)} strokeWidth={0.6} opacity={0.5} />)}
        {pattern === 'knit' && Array.from({ length: 20 }, (_, i) => <line key={i} x1={i * 5 + 2} y1={0} x2={i * 5 + 2} y2={100} stroke={detail} strokeWidth={0.7} opacity={0.45} />)}
      </g>
      {shape.extra && kind !== 'hoodie' ? <path d={shape.extra} fill={extraFill} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" /> : null}
      {shape.details.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={pattern === 'denim' && kind === 'pants' ? '#D6A55A' : detail}
          strokeWidth={1}
          strokeDasharray={pattern === 'denim' ? '2 1.6' : undefined}
          strokeLinecap="round"
        />
      ))}
      {shape.buttons?.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={1.4} fill={outline} />)}
    </svg>
  );
}

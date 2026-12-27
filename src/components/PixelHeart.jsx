// A single silhouette keeps the pixel steps seamless at fractional scales.
export const PixelHeart = ({ width = 24, height = 24, ...props }) => (
  <svg
    aria-hidden="true"
    role="presentation"
    xmlns="http://www.w3.org/2000/svg"
    width={width}
    height={height}
    viewBox="0 0 24 24"
    fill="currentColor"
    {...props}
  >
    <path d="M5 2h4v2h2v2h2V4h2V2h4v2h2v2h2v6h-2v2h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3v-2H1V6h2V4h2Z" />
  </svg>
);

import React from "react";

// Dessins au trait des commandes. Le texte du bouton porte le nom accessible.
const drawings = {
  previous: <path d="M23 12H1M9 4L1 12L9 20" />,
  forward: <path d="M1 12H23M15 4L23 12L15 20" />,
  back: <path d="M15 5l-7 7 7 7" strokeWidth="2.6" />,
  next: <path d="M9 5l7 7-7 7" strokeWidth="2.6" />,
  fold: <path d="M3 4v16M20 6l-6 6 6 6M13 6l-6 6 6 6" />,
  unfold: <path d="M3 4v16M7 6l6 6-6 6M14 6l6 6-6 6" />,
  stop: <path d="M5 5h14v14H5Z" fill="currentColor" />,
  clock: (
    <>
      <circle cx="12" cy="14" r="8.5" />
      <path d="M9 1.5h6M12 2v3m6 2 2-2m-8 9V8m0 6 3 2" strokeWidth="2" />
    </>
  ),
  list: <path d="M8 5h14M8 12h14M8 19h14M2 5h3m-3 7h3m-3 7h3" strokeWidth="2.4" />,
  duel: (
    <path
      d="M3 3l5 1 11 12-3 3L4 8ZM15 20l5-5m-2 3 4 4M14 8l3-4 4-1-1 5-4 3M5 15l5 5m-4-2-4 4m5-5 4-4"
      strokeWidth="2"
    />
  ),
  play: <path d="M6 3 21 12 6 21Z" fill="currentColor" />,
  learn: (
    <>
      <path d="M12 6Q8 3 1 4v15q7-1 11 2 4-3 11-2V4q-7-1-11 2v15" />
      <path d="M4 8q3 0 5 1m-5 3q3 0 5 1m6-4q2-1 5-1m-5 5q2-1 5-1" />
    </>
  ),
  podium: (
    <>
      <path d="M1 22v-9h7v9m0-9V9h8v13m0-7h7v7H1ZM10 9V1" />
      <path d="m10 1 8 2-8 2Z" fill="currentColor" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="7" r="5" />
      <path d="M2 22c1-11 19-11 20 0ZM6 18l-1 3m4-5-2 5m5-5-2 5" />
    </>
  ),
  settings: (
    <>
      <path d="M1 5h4m5 0h13M1 12h13m5 0h4M1 19h6m5 0h11" />
      <path d="M5 3h5v4H5Zm9 7h5v4h-5Zm-7 7h5v4H7Z" />
    </>
  ),
};

export default function NavigationIcon({ name }) {
  return (
    <svg
      className="maps-navigation-icon"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {drawings[name]}
    </svg>
  );
}

import React from "react";

// Dessins au trait des commandes. Le texte du bouton porte le nom accessible.
const drawings = {
  play: <path d="M6 3 21 12 6 21Z" fill="currentColor" />,
  train: (
    <>
      <circle cx="11" cy="13" r="9.5" />
      <circle cx="11" cy="13" r="6" />
      <circle cx="11" cy="13" r="2" fill="currentColor" />
      <path d="m11 13 8-8m-2 2V4l3-3v3h3l-3 3Z" />
    </>
  ),
  learn: (
    <>
      <path d="M12 6Q8 3 1 4v15q7-1 11 2 4-3 11-2V4q-7-1-11 2v15" />
      <path d="M4 8q3 0 5 1m-5 3q3 0 5 1m6-4q2-1 5-1m-5 5q2-1 5-1" />
    </>
  ),
  rules: <path d="M4 2h12l4 4v16H4Zm11 0v5h5M8 11h8m-8 4h8m-8 4h5" />,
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

import React from "react";

export const Album = React.lazy(() => import("./GameSheets").then((m) => ({ default: m.Album })));
export const RecordList = React.lazy(() =>
  import("./GameSheets").then((m) => ({ default: m.RecordList }))
);
export const Review = React.lazy(() => import("../Review").then((m) => ({ default: m.Review })));
export const Notebook = React.lazy(() =>
  import("./GameSheets").then((m) => ({ default: m.Notebook }))
);

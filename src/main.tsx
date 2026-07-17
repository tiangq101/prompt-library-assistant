import React from "react";
import ReactDOM from "react-dom/client";
import { LibraryApp } from "./LibraryApp";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LibraryApp variant="manage" />
  </React.StrictMode>,
);

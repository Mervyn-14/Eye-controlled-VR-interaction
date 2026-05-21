import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import EyeballControl from "./pages/EyeballControl";
import SignalControl from "./pages/SignalControl";
import "./App.css"; // Keep original styles just in case

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/eyeball" element={<EyeballControl />} />
        <Route path="/signal" element={<SignalControl />} />
      </Routes>
    </BrowserRouter>
  );
}

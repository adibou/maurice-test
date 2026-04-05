import { Routes, Route } from "react-router-dom";
import BonjourPage from "./bonjour/BonjourPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<BonjourPage />} />
    </Routes>
  );
}

// frontend/src/App.tsx
import { MeetingGrid } from "./components/MeetingGrid";
import "./App.css";

function App() {
  return (
    <div style={{ maxWidth: 1400, margin: "0 auto", padding: 24 }}>
      <MeetingGrid />
    </div>
  );
}

export default App;

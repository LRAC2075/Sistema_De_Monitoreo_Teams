import { EventsStreamProvider } from "./context/EventsStreamProvider";
import { MeetingGrid } from "./components/MeetingGrid";
import "./App.css";

function App() {
  return (
    <EventsStreamProvider>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: 24 }}>
        <MeetingGrid />
      </div>
    </EventsStreamProvider>
  );
}

export default App;

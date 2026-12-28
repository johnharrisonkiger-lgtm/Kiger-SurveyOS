import { AuthGate } from "./components/AuthGate";
import { DealWorkspace } from "./components/DealWorkspace";

export default function App() {
  return (
    <AuthGate>
      <DealWorkspace />
    </AuthGate>
  );
}

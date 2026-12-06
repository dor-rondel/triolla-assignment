import { useEffect, useState } from "react";

/**
 * Hello-world shell that confirms the API proxy is reachable.
 */
export function App() {
  const [health, setHealth] = useState("Checking API…");

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json())
      .then((data: { ok?: boolean }) => {
        setHealth(data.ok ? "API ok" : "API down");
      })
      .catch(() => {
        setHealth("API down");
      });
  }, []);

  return (
    <main className="min-h-dvh bg-stone-50 p-6 text-stone-900">
      <h1 className="text-2xl font-semibold tracking-tight">Squanchy Bakery</h1>
      <p className="mt-2 text-stone-600">{health}</p>
    </main>
  );
}

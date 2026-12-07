import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactElement } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { createQueryClient } from "./api/query-client";
import { DashboardPage } from "./pages/dashboard-page";
import { FridgePage } from "./pages/fridge-page";
import { UploadPage } from "./pages/upload-page";

/**
 * Query cache plus router. Pages fetch through hooks; filters live in the URL.
 */
export function App(): ReactElement {
  const [queryClient] = useState(() => createQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/fridges/:fridgeKey" element={<FridgePage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

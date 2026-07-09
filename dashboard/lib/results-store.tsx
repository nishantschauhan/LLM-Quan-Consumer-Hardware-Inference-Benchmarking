"use client";

import * as React from "react";

import { isResultsFile, type ResultsFile } from "@/lib/types";

interface ResultsContextValue {
  data: ResultsFile | null;
  status: "loading" | "ready" | "empty" | "error";
  errorMessage: string | null;
  sourceLabel: string | null;
  loadFromFile: (file: File) => Promise<void>;
  reset: () => void;
}

const ResultsContext = React.createContext<ResultsContextValue | null>(null);

export function ResultsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<ResultsFile | null>(null);
  const [status, setStatus] = React.useState<ResultsContextValue["status"]>("loading");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;

    fetch("/results.json", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        if (!isResultsFile(json)) throw new Error("results.json is missing a `runs` array");
        if (json.runs.length === 0) {
          setStatus("empty");
          return;
        }
        setData(json);
        setSourceLabel("public/results.json (default)");
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("empty");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadFromFile = React.useCallback(async (file: File) => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      if (!isResultsFile(json)) {
        throw new Error("This file doesn't look like a benchmark results.json (missing `runs` array).");
      }
      if (json.runs.length === 0) {
        setStatus("empty");
        return;
      }
      setData(json);
      setSourceLabel(file.name);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Failed to parse file");
    }
  }, []);

  const reset = React.useCallback(() => {
    setData(null);
    setSourceLabel(null);
    setStatus("empty");
    setErrorMessage(null);
  }, []);

  const value = React.useMemo(
    () => ({ data, status, errorMessage, sourceLabel, loadFromFile, reset }),
    [data, status, errorMessage, sourceLabel, loadFromFile, reset]
  );

  return <ResultsContext.Provider value={value}>{children}</ResultsContext.Provider>;
}

export function useResults() {
  const ctx = React.useContext(ResultsContext);
  if (!ctx) throw new Error("useResults must be used within a ResultsProvider");
  return ctx;
}

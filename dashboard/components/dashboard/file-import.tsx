"use client";

import * as React from "react";
import { Upload } from "lucide-react";

import { useResults } from "@/lib/results-store";
import { Button } from "@/components/ui/button";

export function FileImport() {
  const { loadFromFile, sourceLabel, status } = useResults();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void loadFromFile(file);
  };

  return (
    <div
      className="flex items-center gap-2"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Button
        variant={dragging ? "default" : "outline"}
        size="sm"
        onClick={() => inputRef.current?.click()}
        disabled={status === "loading"}
      >
        <Upload className="h-3.5 w-3.5" />
        Import results.json
      </Button>
      {sourceLabel && (
        <span className="hidden max-w-[220px] truncate text-xs text-muted-foreground sm:inline">
          {sourceLabel}
        </span>
      )}
    </div>
  );
}

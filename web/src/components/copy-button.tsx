"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // 클립보드가 막혀 있어도 번호는 화면에 남아 있다
    }
  }

  return (
    <Button size="sm" variant="outline" aria-label="사업자번호 복사" onClick={copy} className={className}>
      <Copy />
      {copied ? "복사됨" : "복사"}
    </Button>
  );
}

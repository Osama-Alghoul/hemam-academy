"use client";

import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function Error() {
  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col items-center justify-center gap-6 p-4"
    >
      <div className="text-center space-y-2">
        <h1 className="text-9xl font-bold bg-clip-text text-transparent bg-linear-to-r from-destructive to-destructive/50">
          500
        </h1>
        <h2 className="text-3xl font-bold tracking-tight">حدث خطأ</h2>
        <p className="text-muted-foreground max-w-md mx-auto">
          نعتذر، حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى لاحقًا.
        </p>
      </div>
      <Link href="/">
        <Button size="lg" variant="default">
          <ArrowLeft className="ml-2 h-5 w-5" />
          العودة إلى الرئيسية
        </Button>
      </Link>
    </div>
  );
}

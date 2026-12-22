"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";

export function VentureNameEditable({ currentName }: { currentName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setName(currentName);
      setError("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("שם המיזם קצר מדי");
      return;
    }
    if (trimmed === currentName) {
      setOpen(false);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/venture/set-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "שמירת שם המיזם נכשלה");
      }
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "שגיאה");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="group inline-flex items-center gap-2 text-start text-xl leading-tight font-semibold text-foreground transition-colors hover:text-brand-ink"
        title="שינוי שם המיזם"
      >
        <span>{currentName}</span>
        <Pencil className="size-3.5 shrink-0 text-gray-400 transition-colors group-hover:text-brand-ink" />
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>שינוי שם המיזם</DialogTitle>
              <DialogDescription>
                השם יתעדכן בכל מקום בפורטל, כולל משוב יום ההדגמה.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 py-4">
              <Label htmlFor="venture_name_edit">שם המיזם</Label>
              <Input
                id="venture_name_edit"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="שם המיזם"
                autoFocus
                maxLength={120}
                required
              />
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={submitting}
              >
                ביטול
              </Button>
              <Button
                type="submit"
                loading={submitting}
                disabled={name.trim().length < 2}
                className="min-w-28"
              >
                שמירת השם
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

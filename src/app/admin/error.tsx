"use client";

import { ErrorState } from "@/components/kronos/ui";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-10">
      <ErrorState
        description="Não foi possível renderizar esta tela. Tente novamente ou recarregue a página."
        onRetry={reset}
      />
    </div>
  );
}

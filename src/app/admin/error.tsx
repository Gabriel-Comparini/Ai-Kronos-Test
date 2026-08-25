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
        description="A tela não pôde ser renderizada. Os dados locais podem estar corrompidos — tente novamente ou restaure os dados de exemplo recarregando após limpar o armazenamento."
        onRetry={reset}
      />
    </div>
  );
}

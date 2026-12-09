// Renders nothing. It tells Next.js that a page is built on each visit on purpose,
// because its link-preview details (generateMetadata) read fresh data from the database.
import { connection } from "next/server";
import { Suspense } from "react";

async function Connection() {
  await connection();
  return null;
}

export function DynamicMarker() {
  return (
    <Suspense fallback={null}>
      <Connection />
    </Suspense>
  );
}

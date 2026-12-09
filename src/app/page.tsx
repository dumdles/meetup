import { HomeClient } from "@/components/HomeClient";
import { PageTransition } from "@/components/PageTransition";

export default function Home() {
  return (
    <PageTransition>
      <HomeClient />
    </PageTransition>
  );
}

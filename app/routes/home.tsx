import { Allocation } from "~/components/Allocation";
import { Beats } from "~/components/Beats";
import { Benefits } from "~/components/Benefits";
import { Faq } from "~/components/Faq";
import { Footer } from "~/components/Footer";
import { Hero } from "~/components/Hero";
import { Nav } from "~/components/Nav";
import { Proof } from "~/components/Proof";
import { Range } from "~/components/Range";
import { Road } from "~/components/Road";
import { Variants } from "~/components/Variants";
import { useCarFocus } from "~/hooks/useCarFocus";
import { StageProvider } from "~/showcase/StageProvider";

import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [
    { title: "Superio: Supercar Showcase" },
    {
      name: "description",
      content: "Superio, a scroll-driven 3D showcase of a mid-engined hypercar.",
    },
  ];
}

/** Sections live inside the provider so they can talk to the 3D stage. */
function Page() {
  useCarFocus();

  return (
    <>
      <Nav />
      <main id="top">
        <Hero />
        <Beats />
        <Variants />
        <Benefits />
        <Road />
        <Proof />
        <Range />
        <Faq />
        <Allocation />
      </main>
      <Footer />
    </>
  );
}

export default function Home() {
  return (
    <StageProvider>
      <Page />
    </StageProvider>
  );
}

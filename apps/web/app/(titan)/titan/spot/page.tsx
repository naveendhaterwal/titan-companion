import { SwapCard } from "@/components/titan/SwapCard";

/** Live-style URL: /titan/spot?<inputMint>-<outputMint> loads that pair and follows pair changes. */
export default function TitanSpotPage() {
  return <SwapCard syncUrl />;
}

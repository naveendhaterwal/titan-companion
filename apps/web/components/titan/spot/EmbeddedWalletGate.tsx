"use client";

import { ArrowLeftRight, EyeOff, Loader2, ShieldCheck, Wallet } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { PrimaryButton } from "./ui";

const POINTS = [
  { icon: Wallet, title: "Separate wallet", body: "A new wallet generated for your DCA and conditional orders." },
  {
    icon: ArrowLeftRight,
    title: "Allocated Funds",
    body: "Funds for your DCA and conditional orders are held here. You can withdraw them anytime.",
  },
  {
    icon: EyeOff,
    title: "Full Self-Custody",
    body: "Your private keys are exclusively yours. Nobody but you ever has access to your funds or private keys.",
  },
];

/**
 * DCA, Conditional and Slice run from a Titan embedded wallet. Logged out this shows the
 * same explainer as the live site; connected, it offers a (simulated) wallet creation.
 */
export function EmbeddedWalletGate() {
  const { walletConnected, setWalletModalOpen, embeddedWalletCreating, createEmbeddedWallet } = useTitan();

  return (
    <div data-companion="titan-embedded-wallet-gate" className="flex flex-col items-center">
      {/* Generic shield glyph (not Titan artwork) */}
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#20201d] text-[#f2d363]">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <h3 className="mt-6 font-serif text-2xl leading-8 text-white">Titan embedded wallet</h3>
      <p className="mt-2 text-center text-base leading-6 text-[#c2c1bc]">
        Automated orders run from a Titan embedded wallet. A dedicated wallet that executes your{" "}
        <span className="text-[#f2d363]">DCA</span> and <span className="text-[#f2d363]">conditional orders</span> on your
        behalf.
      </p>
      <div className="mt-3 flex h-[26px] items-center gap-1.5 rounded-full border border-[#33312e] bg-[#20201d] px-2 text-sm text-[#c2c1bc]">
        Powered by: <span className="text-[#a8a69f]">Simulated wallet</span>
      </div>

      <div className="mt-6 w-full space-y-3 rounded-xl border border-[#33312e] bg-[#151513] px-5 py-[21px]">
        {POINTS.map(({ icon: Icon, title, body }) => (
          <div key={title}>
            <div className="flex items-center gap-3">
              <Icon className="h-4 w-4 text-[#f2d363]" />
              <span className="text-base font-medium text-white">{title}</span>
            </div>
            <p className="mt-0.5 text-sm text-[#a8a69f]">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 w-full">
        {!walletConnected ? (
          <PrimaryButton data-companion="titan-embedded-connect" onClick={() => setWalletModalOpen(true)}>
            Connect Wallet
          </PrimaryButton>
        ) : (
          <PrimaryButton
            data-companion="titan-embedded-create"
            disabled={embeddedWalletCreating}
            onClick={createEmbeddedWallet}
            className="flex items-center justify-center gap-2"
          >
            {embeddedWalletCreating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Creating embedded wallet…
              </>
            ) : (
              "Create embedded wallet (simulated)"
            )}
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}

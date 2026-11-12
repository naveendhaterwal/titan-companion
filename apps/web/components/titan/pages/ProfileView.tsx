"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, Check, Copy, Gift, LogOut, Pencil, TrendingDown, TrendingUp } from "lucide-react";
import { useTitan } from "@/lib/products/titan/state";
import { TITAN_TOKENS } from "@/lib/products/titan/tokens";
import { shortAddress } from "@/lib/products/titan/fixtures/leaderboard";
import {
  PROFILE_ACTIVITY,
  PROFILE_BADGES,
  PROFILE_REFERRALS,
  PROFILE_STATS,
  change24h,
  validateUsername,
} from "@/lib/products/titan/fixtures/profile";
import { ConnectWalletGate, LetterAvatar, PageColumn, SimulatedPill, pct, serif, usd } from "./shared";

/**
 * titan.exchange/profile: logged out it is only "Connect your wallet" (matched to live). Logged in
 * it shows the analytics the docs describe (net worth, trading edge = outperformance + fee
 * savings, volume, trades, badges) plus username and referral links, all simulated.
 */
export function ProfileView() {
  const { walletConnected } = useTitan();
  if (!walletConnected) {
    return (
      <PageColumn companion="titan-profile">
        <ConnectWalletGate companion="titan-profile-connect" />
      </PageColumn>
    );
  }
  return <ProfileConnected />;
}

const card = "rounded-2xl border border-[#33312e]";

function ProfileConnected() {
  const { walletAddress, disconnectWallet, showToast, userBalances, tradeHistory, selectTokenBySymbol } = useTitan();
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const draftError = draft ? validateUsername(draft) : null;

  const holdings = useMemo(() => {
    const tokens = Object.values(TITAN_TOKENS);
    return Object.entries(userBalances)
      .map(([symbol, balance]) => {
        const t = tokens.find((x) => x.symbol.toUpperCase() === symbol.toUpperCase());
        if (!t || balance <= 0) return null;
        const value = balance * t.usdPrice;
        const chg = change24h(t.symbol);
        return { symbol: t.symbol, name: t.name, balance, price: t.usdPrice, value, chg, pnl: value - value / (1 + chg / 100) };
      })
      .filter((h): h is NonNullable<typeof h> => h !== null)
      .sort((a, b) => b.value - a.value);
  }, [userBalances]);

  const netWorth = holdings.reduce((s, h) => s + h.value, 0);
  const pnl = holdings.reduce((s, h) => s + h.pnl, 0);
  const pnlPct = netWorth ? (pnl / (netWorth - pnl)) * 100 : 0;
  const edge = PROFILE_STATS.outperformanceUsd + PROFILE_STATS.feeSavingsUsd;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard can be blocked (permissions, insecure context); the toast still confirms the value.
    }
    showToast(`${label} copied`, "success");
  };

  const startEdit = () => {
    setDraft(username ?? "");
    setEditing(true);
  };
  const save = () => {
    const v = draft.trim();
    if (validateUsername(v)) return;
    setUsername(v);
    setEditing(false);
    showToast(`Username set to @${v}`, "success");
  };

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const referralLink = username ? `${origin}/titan?ref=${username}` : "";

  const activity = [
    ...tradeHistory.map((t) => ({ id: t.id, type: "Swap", detail: `${t.inAmount} ${t.inToken} → ${t.outAmount} ${t.outToken}`, when: t.time, tx: t.txHash })),
    ...PROFILE_ACTIVITY,
  ];

  return (
    <PageColumn companion="titan-profile" className="pt-[30px]">
      {/* Identity */}
      <section data-companion="titan-profile-identity" className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <LetterAvatar text={username ?? walletAddress} size={56} gold />
          <div>
            <div className="flex items-center gap-3">
              <h1 className={`${serif} text-[32px] leading-[40px] text-white`}>{username ? `@${username}` : "Your profile"}</h1>
              <SimulatedPill />
            </div>
            {editing ? (
              <form
                className="mt-2 flex flex-wrap items-center gap-2"
                data-companion="titan-profile-username-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                <input
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.toLowerCase())}
                  placeholder="username"
                  maxLength={15}
                  aria-label="Username"
                  className="h-9 w-48 rounded-lg border border-[#33312e] bg-[#151513] px-3 text-sm text-white outline-none focus:border-[#f2d363]"
                />
                <button type="submit" disabled={!draft || !!draftError} className="h-9 rounded-full bg-[#f2d363] px-4 text-sm font-medium text-[#0d0d0c] transition enabled:active:scale-95 disabled:opacity-40">
                  Save
                </button>
                <button type="button" onClick={() => setEditing(false)} className="h-9 rounded-full px-3 text-sm text-[#a8a69f] hover:text-white">
                  Cancel
                </button>
                <span className="w-full text-xs text-[#f34f6a]">{draftError ?? ""}</span>
              </form>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-[#a8a69f]">
                <span className="font-mono">{shortAddress(walletAddress)}</span>
                <button type="button" onClick={() => copy(walletAddress, "Wallet address")} className="flex items-center gap-1 hover:text-white" data-companion="titan-profile-copy-address">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button type="button" onClick={startEdit} className="flex items-center gap-1 text-[#f2d363] hover:underline" data-companion="titan-profile-set-username">
                  <Pencil className="h-3.5 w-3.5" /> {username ? "Edit username" : "Set username"}
                </button>
              </div>
            )}
          </div>
        </div>
        <button type="button" onClick={disconnectWallet} className="flex h-10 items-center gap-2 rounded-full border border-[#33312e] px-5 text-sm font-medium text-white transition hover:bg-white/5 active:scale-95" data-companion="titan-profile-disconnect">
          <LogOut className="h-4 w-4" /> Disconnect
        </button>
      </section>

      {/* Analytics */}
      <section data-companion="titan-profile-stats" className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Net worth" value={usd(netWorth)} />
        <Tile
          label="24h PnL"
          value={`${pnl >= 0 ? "+" : "-"}${usd(Math.abs(pnl))}`}
          sub={pct(pnlPct)}
          tone={pnl >= 0 ? "up" : "down"}
        />
        <Tile label="Total volume" value={usd(PROFILE_STATS.totalVolumeUsd)} sub={`${PROFILE_STATS.trades.toLocaleString("en-US")} trades`} />
        <Tile
          label="Trading edge"
          value={usd(edge)}
          sub={`${usd(PROFILE_STATS.outperformanceUsd)} outperformance + ${usd(PROFILE_STATS.feeSavingsUsd)} fee savings`}
          gold
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Holdings */}
          <section data-companion="titan-profile-holdings" className={card}>
            <h2 className="border-b border-[#33312e] px-5 py-4 text-base font-medium text-white">Holdings</h2>
            <table className="w-full text-left text-sm text-white">
              <thead>
                <tr className="text-[#a8a69f]">
                  <th className="px-5 py-3 font-medium">Token</th>
                  <th className="py-3 text-right font-medium">Balance</th>
                  <th className="py-3 text-right font-medium">Value</th>
                  <th className="py-3 text-right font-medium">24h</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.symbol} className="border-t border-[#33312e]">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <LetterAvatar text={h.symbol} size={28} />
                        <div>
                          <div className="font-medium">{h.symbol}</div>
                          <div className="text-xs text-[#a8a69f]">{h.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-right tabular-nums">{h.balance.toLocaleString("en-US", { maximumFractionDigits: 4 })}</td>
                    <td className="py-3 text-right tabular-nums">{usd(h.value)}</td>
                    <td className={`py-3 text-right tabular-nums ${h.chg >= 0 ? "text-[#3fd39b]" : "text-[#f34f6a]"}`}>{pct(h.chg)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          selectTokenBySymbol(h.symbol);
                          router.push("/titan/swap");
                        }}
                        className="rounded-full border border-[#33312e] px-3 py-1 text-xs text-white transition hover:bg-white/5 active:scale-95"
                      >
                        Trade
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Activity */}
          <section data-companion="titan-profile-activity" className={card}>
            <h2 className="border-b border-[#33312e] px-5 py-4 text-base font-medium text-white">Activity</h2>
            <ul>
              {activity.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#33312e] px-5 py-3 text-sm first:border-t-0">
                  <div>
                    <div className="text-white">{a.type}</div>
                    <div className="text-xs text-[#a8a69f]">{a.detail}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#a8a69f]">{a.when}</div>
                    <button type="button" onClick={() => copy(a.tx, "Transaction id")} className="font-mono text-xs text-[#c2c1bc] hover:text-white" title="Copy simulated transaction id">
                      {a.tx}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          {/* Referrals */}
          <section data-companion="titan-profile-referrals" className={`${card} p-5`}>
            <h2 className="flex items-center gap-2 text-base font-medium text-white">
              <Gift className="h-4 w-4 text-[#f2d363]" /> Referrals
            </h2>
            {username ? (
              <>
                <p className="mt-1 text-sm text-[#a8a69f]">Your username is your invite code. Share the link to refer traders.</p>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#151513] p-2 pl-3">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-[#c2c1bc]">{referralLink}</span>
                  <button
                    type="button"
                    onClick={() => copy(referralLink, "Referral link")}
                    data-companion="titan-profile-copy-referral"
                    className="flex shrink-0 items-center gap-1 rounded-full bg-[#f2d363] px-3 py-1.5 text-xs font-medium text-[#0d0d0c] transition hover:brightness-105 active:scale-95"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy link
                  </button>
                </div>
                <button type="button" onClick={() => copy(username, "Invite code")} className="mt-2 flex items-center gap-1 text-xs text-[#a8a69f] hover:text-white">
                  <Check className="h-3.5 w-3.5" /> Invite code: <span className="font-mono text-white">{username}</span>
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm text-[#a8a69f]">Set a username first. It becomes your invite code.</p>
                <button type="button" onClick={startEdit} className="mt-3 h-9 rounded-full bg-[#f2d363] px-4 text-sm font-medium text-[#0d0d0c] transition hover:brightness-105 active:scale-95">
                  Set username
                </button>
              </>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <MiniStat label="Referred" value={String(PROFILE_REFERRALS.length)} />
              <MiniStat label="Group volume" value={usd(PROFILE_REFERRALS.reduce((s, r) => s + r.volumeUsd, 0) + PROFILE_STATS.totalVolumeUsd)} />
            </div>
            <ul className="mt-3 divide-y divide-[#33312e] text-sm">
              {PROFILE_REFERRALS.map((r) => (
                <li key={r.name} className="flex justify-between py-2">
                  <span className="text-white">
                    {r.name} <span className="text-xs text-[#a8a69f]">· {r.joined}</span>
                  </span>
                  <span className="tabular-nums text-[#c2c1bc]">{usd(r.volumeUsd)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Badges */}
          <section data-companion="titan-profile-badges" className={`${card} p-5`}>
            <h2 className="flex items-center gap-2 text-base font-medium text-white">
              <Award className="h-4 w-4 text-[#f2d363]" /> Badges
            </h2>
            <ul className="mt-3 space-y-2">
              {PROFILE_BADGES.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-lg bg-[#151513] p-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#262113] text-[#f2d363]">
                    <Award className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm text-white">{b.label}</div>
                    <div className="text-xs text-[#a8a69f]">{b.hint}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </PageColumn>
  );
}

function Tile({ label, value, sub, tone, gold }: { label: string; value: string; sub?: string; tone?: "up" | "down"; gold?: boolean }) {
  const Icon = tone === "up" ? TrendingUp : TrendingDown;
  return (
    <div className={`${card} p-5`}>
      <div className="text-sm text-[#a8a69f]">{label}</div>
      <div className={`mt-1 text-2xl font-medium tabular-nums ${gold ? "text-[#f2d363]" : tone === "down" ? "text-[#f34f6a]" : tone === "up" ? "text-[#3fd39b]" : "text-white"}`}>{value}</div>
      {sub && (
        <div className="mt-1 flex items-center gap-1 text-xs text-[#a8a69f]">
          {tone && <Icon className="h-3.5 w-3.5" />}
          {sub}
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[#151513] p-3">
      <div className="text-xs text-[#a8a69f]">{label}</div>
      <div className="mt-0.5 font-medium tabular-nums text-white">{value}</div>
    </div>
  );
}

'use client';

import React from 'react';
import type { SwapLeg, WorkerCompliance } from '@/types/shiftquota';
import { firstName, fmtCompactDayTime } from '@/types/shiftquota';

interface CycleFlowDiagramProps {
  cycleLength: 1 | 2 | 3;
  legs: SwapLeg[];
  compliance?: WorkerCompliance[];
}

function orderCycleLegs(legs: SwapLeg[]): SwapLeg[] {
  if (legs.length <= 1) return legs;
  const ordered: SwapLeg[] = [legs[0]];
  const used = new Set<number>([0]);
  while (ordered.length < legs.length) {
    const lastTo = ordered[ordered.length - 1].to_worker_id;
    const nextIdx = legs.findIndex(
      (l, idx) => !used.has(idx) && l.from_worker_id === lastTo,
    );
    if (nextIdx === -1) break;
    used.add(nextIdx);
    ordered.push(legs[nextIdx]);
  }
  if (ordered.length !== legs.length) return legs;
  return ordered;
}

function shortHall(hall: string): string {
  if (hall.includes('C3')) return 'C3';
  if (hall.includes('Goodyear')) return 'Goodyear';
  if (hall.includes('Putnam')) return "Putnam's";
  if (hall.includes('Crossroads')) return 'Crossroads';
  return hall.split(' ')[0];
}

function complianceFor(
  workerId: number,
  compliance?: WorkerCompliance[],
): WorkerCompliance | undefined {
  return compliance?.find((c) => c.worker_id === workerId);
}

function hoursLabel(c?: WorkerCompliance): string {
  if (!c) return '';
  return `${c.hours_before.toFixed(1)}h → ${c.hours_after.toFixed(1)}h`;
}

function statusColors(c?: WorkerCompliance): {
  stroke: string;
  badgeBg: string;
  badgeText: string;
  tag: string;
} {
  if (!c) {
    return {
      stroke: '#CBD5E1',
      badgeBg: '#F1F5F9',
      badgeText: '#475569',
      tag: 'Verified',
    };
  }
  if (c.visa_status === 'F1') {
    if (c.hours_after >= 20) {
      return {
        stroke: '#FDA4AF',
        badgeBg: '#FFF1F2',
        badgeText: '#BE123C',
        tag: 'F-1 · At 20h Cap',
      };
    }
    if (c.hours_after >= 18) {
      return {
        stroke: '#FCD34D',
        badgeBg: '#FFFBEB',
        badgeText: '#B45309',
        tag: 'F-1 · Safe',
      };
    }
    return {
      stroke: '#6EE7B7',
      badgeBg: '#ECFDF5',
      badgeText: '#047857',
      tag: 'F-1 · Safe',
    };
  }
  return {
    stroke: '#CBD5E1',
    badgeBg: '#F1F5F9',
    badgeText: '#334155',
    tag: 'Domestic',
  };
}

export default function CycleFlowDiagram({
  cycleLength,
  legs,
  compliance,
}: CycleFlowDiagramProps) {
  const ordered = orderCycleLegs(legs);

  // 3-Way Directed Cycle: A -> B -> C -> A
  if (cycleLength === 3 && ordered.length === 3) {
    const nodes = [
      {
        id: ordered[0].from_worker_id,
        name: firstName(ordered[0].from_worker_name),
        fullName: ordered[0].from_worker_name,
        gives: ordered[0],
        x: 16,
      },
      {
        id: ordered[1].from_worker_id,
        name: firstName(ordered[1].from_worker_name),
        fullName: ordered[1].from_worker_name,
        gives: ordered[1],
        x: 266,
      },
      {
        id: ordered[2].from_worker_id,
        name: firstName(ordered[2].from_worker_name),
        fullName: ordered[2].from_worker_name,
        gives: ordered[2],
        x: 516,
      },
    ];
    const boxW = 188;
    const boxH = 82;
    const boxY = 18;

    return (
      <svg
        viewBox="0 0 720 156"
        className="w-full h-auto block"
        role="img"
        aria-label={`3-way cycle: ${nodes.map((n) => n.name).join(' to ')} and back`}
      >
        <defs>
          <marker
            id="sq-arrow-3"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#475569" />
          </marker>
        </defs>

        {/* Arrow 0 -> 1 */}
        <line
          x1={nodes[0].x + boxW}
          y1={boxY + boxH / 2}
          x2={nodes[1].x - 5}
          y2={boxY + boxH / 2}
          stroke="#475569"
          strokeWidth="1.5"
          markerEnd="url(#sq-arrow-3)"
        />
        <text
          x={nodes[0].x + boxW + 31}
          y={boxY + boxH / 2 - 8}
          textAnchor="middle"
          fill="#64748B"
          fontSize="10"
          fontFamily="var(--font-jetbrains-mono), monospace"
        >
          {ordered[0].duration_hours}h
        </text>

        {/* Arrow 1 -> 2 */}
        <line
          x1={nodes[1].x + boxW}
          y1={boxY + boxH / 2}
          x2={nodes[2].x - 5}
          y2={boxY + boxH / 2}
          stroke="#475569"
          strokeWidth="1.5"
          markerEnd="url(#sq-arrow-3)"
        />
        <text
          x={nodes[1].x + boxW + 31}
          y={boxY + boxH / 2 - 8}
          textAnchor="middle"
          fill="#64748B"
          fontSize="10"
          fontFamily="var(--font-jetbrains-mono), monospace"
        >
          {ordered[1].duration_hours}h
        </text>

        {/* Return arc 2 -> 0 */}
        <path
          d={`M ${nodes[2].x + boxW / 2} ${boxY + boxH} L ${nodes[2].x + boxW / 2} 130 Q ${nodes[2].x + boxW / 2} 140 ${nodes[2].x + boxW / 2 - 10} 140 L ${nodes[0].x + boxW / 2 + 10} 140 Q ${nodes[0].x + boxW / 2} 140 ${nodes[0].x + boxW / 2} 130 L ${nodes[0].x + boxW / 2} ${boxY + boxH + 6}`}
          fill="none"
          stroke="#475569"
          strokeWidth="1.5"
          strokeDasharray="4 3"
          markerEnd="url(#sq-arrow-3)"
        />
        <rect x="266" y="128" width="188" height="22" rx="4" fill="#F8FAFC" stroke="#E2E8F0" />
        <text
          x="360"
          y="143"
          textAnchor="middle"
          fill="#334155"
          fontSize="10.5"
          fontFamily="var(--font-jetbrains-mono), monospace"
        >
          {nodes[2].name} covers {nodes[0].name} ({ordered[2].duration_hours}h)
        </text>

        {/* Worker Nodes */}
        {nodes.map((node) => {
          const c = complianceFor(node.id, compliance);
          const sc = statusColors(c);
          return (
            <g key={node.id} transform={`translate(${node.x}, ${boxY})`}>
              <rect
                width={boxW}
                height={boxH}
                rx="8"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              <text
                x="12"
                y="22"
                fill="#0F172A"
                fontSize="12.5"
                fontWeight="600"
                fontFamily="var(--font-inter), sans-serif"
              >
                {node.fullName}
              </text>
              <text
                x="12"
                y="40"
                fill="#475569"
                fontSize="10.5"
                fontFamily="var(--font-inter), sans-serif"
              >
                {node.gives.station} · {shortHall(node.gives.dining_hall)}
              </text>
              <text
                x="12"
                y="54"
                fill="#64748B"
                fontSize="10"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {fmtCompactDayTime(node.gives.starts_at)}
              </text>
              <rect
                x="10"
                y="61"
                width={boxW - 20}
                height="15"
                rx="3.5"
                fill={sc.badgeBg}
              />
              <text
                x="16"
                y="72"
                fill={sc.badgeText}
                fontSize="9.5"
                fontWeight="500"
                fontFamily="var(--font-jetbrains-mono), monospace"
              >
                {hoursLabel(c) || 'Verified'} · {sc.tag}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // 2-Way Bidirectional Swap: A <-> B
  if (cycleLength === 2 && ordered.length === 2) {
    const legA = ordered[0];
    const legB = ordered[1];
    const cA = complianceFor(legA.from_worker_id, compliance);
    const cB = complianceFor(legB.from_worker_id, compliance);
    const scA = statusColors(cA);
    const scB = statusColors(cB);

    return (
      <svg
        viewBox="0 0 720 112"
        className="w-full h-auto block"
        role="img"
        aria-label={`2-way swap between ${legA.from_worker_name} and ${legB.from_worker_name}`}
      >
        <defs>
          <marker
            id="sq-arrow-2"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#475569" />
          </marker>
        </defs>

        {/* Left Node */}
        <g transform="translate(16, 14)">
          <rect width="224" height="84" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
          <text x="12" y="23" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="var(--font-inter), sans-serif">
            {legA.from_worker_name}
          </text>
          <text x="12" y="41" fill="#475569" fontSize="10.5" fontFamily="var(--font-inter), sans-serif">
            Trades: {legA.station} · {shortHall(legA.dining_hall)}
          </text>
          <text x="12" y="55" fill="#64748B" fontSize="10" fontFamily="var(--font-jetbrains-mono), monospace">
            {fmtCompactDayTime(legA.starts_at)} ({legA.duration_hours}h)
          </text>
          <rect x="10" y="62" width="204" height="16" rx="3.5" fill={scA.badgeBg} />
          <text x="16" y="73.5" fill={scA.badgeText} fontSize="9.5" fontWeight="500" fontFamily="var(--font-jetbrains-mono), monospace">
            {hoursLabel(cA)} · {scA.tag}
          </text>
        </g>

        {/* Top arrow A -> B */}
        <line x1="242" y1="42" x2="472" y2="42" stroke="#475569" strokeWidth="1.5" markerEnd="url(#sq-arrow-2)" />
        <text x="357" y="34" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="var(--font-jetbrains-mono), monospace">
          {legA.station} ({legA.duration_hours}h)
        </text>

        {/* Bottom arrow B -> A */}
        <line x1="478" y1="70" x2="248" y2="70" stroke="#475569" strokeWidth="1.5" markerEnd="url(#sq-arrow-2)" />
        <text x="357" y="85" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="var(--font-jetbrains-mono), monospace">
          {legB.station} ({legB.duration_hours}h)
        </text>

        {/* Right Node */}
        <g transform="translate(480, 14)">
          <rect width="224" height="84" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
          <text x="12" y="23" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="var(--font-inter), sans-serif">
            {legB.from_worker_name}
          </text>
          <text x="12" y="41" fill="#475569" fontSize="10.5" fontFamily="var(--font-inter), sans-serif">
            Trades: {legB.station} · {shortHall(legB.dining_hall)}
          </text>
          <text x="12" y="55" fill="#64748B" fontSize="10" fontFamily="var(--font-jetbrains-mono), monospace">
            {fmtCompactDayTime(legB.starts_at)} ({legB.duration_hours}h)
          </text>
          <rect x="10" y="62" width="204" height="16" rx="3.5" fill={scB.badgeBg} />
          <text x="16" y="73.5" fill={scB.badgeText} fontSize="9.5" fontWeight="500" fontFamily="var(--font-jetbrains-mono), monospace">
            {hoursLabel(cB)} · {scB.tag}
          </text>
        </g>
      </svg>
    );
  }

  // 1-Way Direct Eligible Pickup: A -> B
  const leg = ordered[0];
  if (!leg) return null;
  const cFrom = complianceFor(leg.from_worker_id, compliance);
  const cTo = complianceFor(leg.to_worker_id, compliance);
  const scFrom = statusColors(cFrom);
  const scTo = statusColors(cTo);

  return (
    <svg
      viewBox="0 0 720 100"
      className="w-full h-auto block"
      role="img"
      aria-label={`1-way pickup from ${leg.from_worker_name} to ${leg.to_worker_name}`}
    >
      <defs>
        <marker
          id="sq-arrow-1"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#475569" />
        </marker>
      </defs>

      {/* Owner Node */}
      <g transform="translate(16, 10)">
        <rect width="224" height="80" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <text x="12" y="22" fill="#64748B" fontSize="9.5" fontWeight="500" fontFamily="var(--font-inter), sans-serif">
          OPEN SHIFT OWNER
        </text>
        <text x="12" y="40" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="var(--font-inter), sans-serif">
          {leg.from_worker_name}
        </text>
        <rect x="10" y="54" width="204" height="16" rx="3.5" fill={scFrom.badgeBg} />
        <text x="16" y="65.5" fill={scFrom.badgeText} fontSize="9.5" fontWeight="500" fontFamily="var(--font-jetbrains-mono), monospace">
          {hoursLabel(cFrom)} · {scFrom.tag}
        </text>
      </g>

      {/* Arrow */}
      <line x1="242" y1="50" x2="472" y2="50" stroke="#475569" strokeWidth="1.5" markerEnd="url(#sq-arrow-1)" />
      <text x="357" y="40" textAnchor="middle" fill="#0F172A" fontSize="10.5" fontWeight="500" fontFamily="var(--font-inter), sans-serif">
        {leg.station} · {shortHall(leg.dining_hall)}
      </text>
      <text x="357" y="66" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="var(--font-jetbrains-mono), monospace">
        {fmtCompactDayTime(leg.starts_at)} ({leg.duration_hours}h)
      </text>

      {/* Recipient Node */}
      <g transform="translate(480, 10)">
        <rect width="224" height="80" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <text x="12" y="22" fill="#047857" fontSize="9.5" fontWeight="600" fontFamily="var(--font-inter), sans-serif">
          ELIGIBLE COVER (FREE + QUALIFIED)
        </text>
        <text x="12" y="40" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="var(--font-inter), sans-serif">
          {leg.to_worker_name}
        </text>
        <rect x="10" y="54" width="204" height="16" rx="3.5" fill={scTo.badgeBg} />
        <text x="16" y="65.5" fill={scTo.badgeText} fontSize="9.5" fontWeight="500" fontFamily="var(--font-jetbrains-mono), monospace">
          {hoursLabel(cTo)} · {scTo.tag}
        </text>
      </g>
    </svg>
  );
}

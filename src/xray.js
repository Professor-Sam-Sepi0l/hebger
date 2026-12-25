/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { el } from "./utils.js";
import { onTrace } from "./xrayBus.js";

export const CIRCUIT_MODULES = [
  { id: "main", label: "main.js", layer: "L3 Entry", x: 380, y: 48, role: "plumbing" },
  { id: "ui", label: "ui.js", layer: "L2 UI", x: 180, y: 145, role: "plumbing" },
  { id: "graph", label: "graph.js", layer: "L2 D3", x: 380, y: 145, role: "plumbing" },
  { id: "audio", label: "audio.js", layer: "L2 Audio", x: 580, y: 145, role: "plumbing" },
  { id: "storage", label: "storage.js", layer: "L2 Store", x: 610, y: 255, role: "plumbing" },
  { id: "state", label: "state.js", layer: "L1 FSM", x: 340, y: 255, role: "socket", socketNum: 4 },
  { id: "dataAdapter", label: "dataAdapter.js", layer: "L0 Adapter", x: 470, y: 365, role: "plumbing" },
  { id: "utils", label: "utils.js", layer: "L0 Socket #1", x: 120, y: 365, role: "socket", socketNum: 1 },
  { id: "patterns", label: "patterns.js", layer: "L0 Socket #2", x: 295, y: 445, role: "socket", socketNum: 2 },
  { id: "gates", label: "gates.js", layer: "L0 Socket #3", x: 625, y: 445, role: "socket", socketNum: 3 },
];

export const CIRCUIT_EDGES = [
  ["main", "ui"],
  ["main", "graph"],
  ["main", "audio"],
  ["main", "state"],
  ["ui", "state"],
  ["ui", "patterns"],
  ["ui", "utils"],
  ["graph", "gates"],
  ["graph", "patterns"],
  ["state", "dataAdapter"],
  ["state", "storage"],
  ["state", "utils"],
  ["dataAdapter", "patterns"],
  ["dataAdapter", "gates"],
  ["gates", "utils"],
];

function roleColor(mod, socketStatus = {}) {
  if (mod.role === "socket") {
    return socketStatus[mod.id] ? "#10b981" : "#ef4444";
  }
  return "#f59e0b";
}

export function mountXrayCircuitBoard(containerEl, { socketStatus = {}, standalone = false } = {}) {
  const d3 = globalThis.d3;
  const logList = el("div", { className: "xray-log" });
  const svgNode = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svgNode.setAttribute("viewBox", "0 0 760 510");
  svgNode.style.width = "100%";
  svgNode.style.height = standalone ? "440px" : "310px";
  svgNode.style.background = "#090b10";
  svgNode.style.borderRadius = "8px";
  svgNode.style.border = "1px solid #262936";

  const wrapper = el("div", { className: "xray-board-wrap" }, [svgNode, logList]);
  containerEl.appendChild(wrapper);

  const nodeMap = Object.fromEntries(CIRCUIT_MODULES.map((m) => [m.id, m]));
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };

  const edgeLayer = svgEl("g");
  const nodeLayer = svgEl("g");
  const packetLayer = svgEl("g");
  svgNode.append(edgeLayer, nodeLayer, packetLayer);

  for (const [a, b] of CIRCUIT_EDGES) {
    edgeLayer.appendChild(
      svgEl("line", {
        x1: nodeMap[a].x,
        y1: nodeMap[a].y,
        x2: nodeMap[b].x,
        y2: nodeMap[b].y,
        stroke: "#283044",
        "stroke-width": 2,
        "stroke-dasharray": "4 3",
      })
    );
  }

  const domBoxes = {};
  const domSubs = {};
  for (const mod of CIRCUIT_MODULES) {
    const g = svgEl("g", { transform: `translate(${mod.x}, ${mod.y})` });
    const col = roleColor(mod, socketStatus);
    const rect = svgEl("rect", {
      class: "circuit-box",
      x: -66,
      y: -24,
      width: 132,
      height: 48,
      rx: 8,
      fill: "#131722",
      stroke: col,
      "stroke-width": 2.2,
    });
    const title = svgEl("text", {
      "text-anchor": "middle",
      y: -3,
      fill: "#f8fafc",
      style: "font-size:12px;font-weight:bold;",
    });
    title.textContent = mod.label;

    const sub = svgEl("text", {
      class: "circuit-sub",
      "text-anchor": "middle",
      y: 14,
      fill: col,
      style: "font-size:10px;",
    });
    sub.textContent =
      mod.role === "socket"
        ? `${mod.layer} • ${socketStatus[mod.id] ? "WIRED" : "OPEN"}`
        : `${mod.layer} • AI Plumbing`;

    g.append(rect, title, sub);
    nodeLayer.appendChild(g);
    domBoxes[mod.id] = rect;
    domSubs[mod.id] = sub;
  }

  function updateSocketStatus(nextStatus) {
    Object.assign(socketStatus, nextStatus);
    for (const mod of CIRCUIT_MODULES) {
      const col = roleColor(mod, socketStatus);
      domBoxes[mod.id].setAttribute("stroke", col);
      domSubs[mod.id].setAttribute("fill", col);
      domSubs[mod.id].textContent =
        mod.role === "socket"
          ? `${mod.layer} • ${socketStatus[mod.id] ? "WIRED" : "OPEN"}`
          : `${mod.layer} • AI Plumbing`;
    }
  }

  function firePacket({ source, target, action, payload }) {
    const src = nodeMap[source];
    const dst = nodeMap[target];

    const row = el(
      "div",
      {
        style: {
          fontFamily: "monospace",
          fontSize: "11px",
          padding: "3px 6px",
          borderBottom: "1px solid #1e2433",
          color: "#cbd5e1",
        },
      },
      [`[${source} → ${target}] ${action} `, payload ? JSON.stringify(payload).slice(0, 75) : ""]
    );
    logList.prepend(row);
    while (logList.childNodes.length > 10) {
      logList.removeChild(logList.lastChild);
    }

    if (!src || !dst) return;

    for (const id of [source, target]) {
      const box = domBoxes[id];
      if (!box) continue;
      box.setAttribute("fill", "#1e293b");
      setTimeout(() => box.setAttribute("fill", "#131722"), 360);
    }

    const dot = svgEl("circle", { cx: src.x, cy: src.y, r: 5, fill: "#38bdf8" });
    packetLayer.appendChild(dot);
    if (d3) {
      d3.select(dot)
        .transition()
        .duration(360)
        .attr("cx", dst.x)
        .attr("cy", dst.y)
        .attr("r", 3)
        .style("opacity", 0.2)
        .remove();
    } else if (dot.animate) {
      const anim = dot.animate(
        [
          { transform: "translate(0px, 0px)", opacity: 1 },
          { transform: `translate(${dst.x - src.x}px, ${dst.y - src.y}px)`, opacity: 0.2 },
        ],
        { duration: 360, easing: "ease-out" }
      );
      anim.onfinish = () => dot.remove();
    } else {
      setTimeout(() => dot.remove(), 360);
    }
  }

  const unsubscribe = onTrace(firePacket);
  return { updateSocketStatus, firePacket, destroy: unsubscribe };
}

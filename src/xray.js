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
  let nodeSelection = null;
  let packetLayer = null;

  if (d3) {
    const svg = d3.select(svgNode);
    const edgeLayer = svg.append("g");
    const nodeLayer = svg.append("g");
    packetLayer = svg.append("g");

    edgeLayer
      .selectAll("line")
      .data(CIRCUIT_EDGES)
      .enter()
      .append("line")
      .attr("x1", (d) => nodeMap[d[0]].x)
      .attr("y1", (d) => nodeMap[d[0]].y)
      .attr("x2", (d) => nodeMap[d[1]].x)
      .attr("y2", (d) => nodeMap[d[1]].y)
      .attr("stroke", "#283044")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4 3");

    nodeSelection = nodeLayer
      .selectAll("g")
      .data(CIRCUIT_MODULES)
      .enter()
      .append("g")
      .attr("transform", (d) => `translate(${d.x}, ${d.y})`);

    nodeSelection
      .append("rect")
      .attr("class", "circuit-box")
      .attr("x", -66)
      .attr("y", -24)
      .attr("width", 132)
      .attr("height", 48)
      .attr("rx", 8)
      .attr("fill", "#131722")
      .attr("stroke", (d) => roleColor(d, socketStatus))
      .attr("stroke-width", 2.2);

    nodeSelection
      .append("text")
      .attr("text-anchor", "middle")
      .attr("y", -3)
      .attr("fill", "#f8fafc")
      .style("font-size", "12px")
      .style("font-weight", "bold")
      .text((d) => d.label);

    nodeSelection
      .append("text")
      .attr("class", "circuit-sub")
      .attr("text-anchor", "middle")
      .attr("y", 14)
      .attr("fill", (d) => roleColor(d, socketStatus))
      .style("font-size", "10px")
      .text((d) =>
        d.role === "socket"
          ? `${d.layer} • ${socketStatus[d.id] ? "WIRED" : "OPEN"}`
          : `${d.layer} • AI Plumbing`
      );
  }

  function updateSocketStatus(nextStatus) {
    Object.assign(socketStatus, nextStatus);
    if (!nodeSelection) return;
    nodeSelection.select(".circuit-box").attr("stroke", (d) => roleColor(d, socketStatus));
    nodeSelection
      .select(".circuit-sub")
      .attr("fill", (d) => roleColor(d, socketStatus))
      .text((d) =>
        d.role === "socket"
          ? `${d.layer} • ${socketStatus[d.id] ? "WIRED" : "OPEN"}`
          : `${d.layer} • AI Plumbing`
      );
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

    if (!d3 || !packetLayer || !src || !dst) return;

    nodeSelection
      .filter((d) => d.id === source || d.id === target)
      .select(".circuit-box")
      .interrupt()
      .attr("fill", "#1e293b")
      .transition()
      .duration(420)
      .attr("fill", "#131722");

    packetLayer
      .append("circle")
      .attr("cx", src.x)
      .attr("cy", src.y)
      .attr("r", 5)
      .attr("fill", "#38bdf8")
      .transition()
      .duration(360)
      .attr("cx", dst.x)
      .attr("cy", dst.y)
      .attr("r", 3)
      .style("opacity", 0.2)
      .remove();
  }

  const unsubscribe = onTrace(firePacket);
  return { updateSocketStatus, firePacket, destroy: unsubscribe };
}

/*
SPDX-License-Identifier: PolyForm-Shield-1.0.0
License-URL: https://polyformproject.org/licenses/shield/1.0.0
Required Notice: Copyright (c) 2026 Professor-Sam-Sepi0l (https://github.com/Professor-Sam-Sepi0l/hebger)
*/

import { getGateInfo } from "./gates.js";
import { PATTERN_COLORS } from "./patterns.js";
import { emitTrace } from "./xrayBus.js";

const CATEGORY_COLORS = {
  "Cutting & Splitting": "#ef4444",
  "Binding & Joining": "#10b981",
  "Voice & Utterance": "#f59e0b",
  "Vector & Crossing": "#22d3ee",
  "Guttural Gates (א·ה·ח·ע)": "#fb923c",
  "Labial Gates (ב·ו·מ·פ)": "#38bdf8",
  "Palatal Gates (ג·י·כ·ק)": "#a855f7",
  "Lingual Gates (ד·ט·ל·נ·ת)": "#4ade80",
  "Sibilant & Dental Gates (ז·ס·ר·ש·צ)": "#f472b6",
  "Loanwords & Stems": "#94a3b8",
};

export function createGraphController({
  gameSvgSelector = "#game-board",
  masterSvgSelector = "#mastergraph-board",
  onNodeClickSfx = () => {},
  onInspectNode = () => {},
} = {}) {
  const d3 = globalThis.d3;
  let nodesData = [];
  let linksData = [];
  let globalNodeScale = 1.0;
  let globalTension = 1.0;
  let globalRepulsion = 1.0;
  let masterSimulation = null;
  let foldTimers = [];

  const svg = d3.select(gameSvgSelector);
  svg.selectAll("*").remove();
  svg
    .append("rect")
    .attr("width", "100%")
    .attr("height", "100%")
    .style("fill", "none")
    .style("pointer-events", "all");

  const container = svg.append("g").attr("class", "zoom-container");
  const zoom = d3
    .zoom()
    .scaleExtent([0.12, 4])
    .on("zoom", (event) => container.attr("transform", event.transform));
  svg.call(zoom).on("dblclick.zoom", null);

  const linkGroup = container.append("g");
  const nodeGroup = container.append("g");
  let linkElements = linkGroup.selectAll("line");
  let nodeElements = nodeGroup.selectAll("g");

  const simulation = d3
    .forceSimulation(nodesData)
    .velocityDecay(0.84)
    .force(
      "link",
      d3
        .forceLink(linksData)
        .id((d) => d.id)
        .distance((d) => (d.source.type === "core" ? 125 : 74) * globalNodeScale * globalTension)
    )
    .force(
      "charge",
      d3
        .forceManyBody()
        .strength((d) => (d.type === "core" ? -1050 : -320) * globalNodeScale * globalRepulsion)
    )
    .force(
      "collide",
      d3
        .forceCollide()
        .radius((d) => (d.type === "core" ? 50 : 30) * globalNodeScale + 14)
        .iterations(3)
    )
    .force("center", d3.forceCenter(window.innerWidth / 2, window.innerHeight / 2));

  simulation.on("tick", () => {
    linkElements
      .attr("x1", (d) => d.source.x)
      .attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x)
      .attr("y2", (d) => d.target.y);
    nodeElements.attr("transform", (d) => `translate(${d.x},${d.y})`);
  });

  function clearFoldTimers() {
    for (const t of foldTimers) clearTimeout(t);
    foldTimers = [];
  }

  function setChildrenHidden(parentId, isHidden) {
    for (const l of linksData) {
      const sId = typeof l.source === "object" ? l.source.id : l.source;
      const tId = typeof l.target === "object" ? l.target.id : l.target;
      if (sId === parentId) {
        const child = nodesData.find((n) => n.id === tId);
        if (child) {
          child.hidden = isHidden;
          if (isHidden) setChildrenHidden(child.id, true);
        }
      }
    }
  }

  function toggleNodeChildren(event, d) {
    if (event) event.stopPropagation();
    if (!["core", "category", "gate", "tri"].includes(d.type)) return;
    const childrenIds = linksData
      .filter((l) => (typeof l.source === "object" ? l.source.id : l.source) === d.id)
      .map((l) => (typeof l.target === "object" ? l.target.id : l.target));
    if (childrenIds.length === 0) return;
    const firstChild = nodesData.find((n) => n.id === childrenIds[0]);
    if (!firstChild) return;

    const nextHidden = !firstChild.hidden;
    if (!nextHidden) {
      for (const cId of childrenIds) {
        const child = nodesData.find((n) => n.id === cId);
        if (child) child.hidden = false;
      }
    } else {
      setChildrenHidden(d.id, true);
    }
    updateGraph();
  }

  function makeDrag(sim) {
    let holdTimer = null;
    let startX = 0;
    let startY = 0;
    let heldFired = false;

    return d3
      .drag()
      .on("start", function (event, d) {
        if (event.sourceEvent) event.sourceEvent.stopPropagation();
        if (!event.active) sim.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
        startX = event.x;
        startY = event.y;
        heldFired = false;
        onNodeClickSfx();

        const ring = d3.select(this).select(".hold-ring");
        const circ = 2 * Math.PI * ((d.type === "core" ? 58 : 38) * globalNodeScale);
        if (ring.node()) {
          ring.attr("stroke-dashoffset", circ);
          ring.transition().duration(650).ease(d3.easeLinear).attr("stroke-dashoffset", 0);
        }
        holdTimer = setTimeout(() => {
          heldFired = true;
          onInspectNode(d);
          if (ring.node()) ring.interrupt().attr("stroke-dashoffset", circ);
          holdTimer = null;
        }, 650);
      })
      .on("drag", function (event, d) {
        d.fx = event.x;
        d.fy = event.y;
        if (Math.hypot(event.x - startX, event.y - startY) > 6 && holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
          const ring = d3.select(this).select(".hold-ring");
          const circ = 2 * Math.PI * ((d.type === "core" ? 58 : 38) * globalNodeScale);
          if (ring.node()) ring.interrupt().attr("stroke-dashoffset", circ);
        }
      })
      .on("end", function (event, d) {
        if (!event.active) sim.alphaTarget(0);
        if (d.type !== "core") {
          d.fx = null;
          d.fy = null;
        }
        const moved = Math.hypot(event.x - startX, event.y - startY);
        if (holdTimer) {
          clearTimeout(holdTimer);
          holdTimer = null;
          const ring = d3.select(this).select(".hold-ring");
          const circ = 2 * Math.PI * ((d.type === "core" ? 58 : 38) * globalNodeScale);
          if (ring.node()) ring.interrupt().attr("stroke-dashoffset", circ);
          // Quick tap / click without dragging also opens node inspection cleanly on touch & trackpads
          if (!heldFired && moved <= 5) {
            onInspectNode(d);
          }
        }
      });
  }

  function updateGraph() {
    const visibleNodes = nodesData.filter((n) => !n.hidden);
    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    const visibleLinks = linksData.filter((l) => {
      const sId = typeof l.source === "object" ? l.source.id : l.source;
      const tId = typeof l.target === "object" ? l.target.id : l.target;
      return visibleIds.has(sId) && visibleIds.has(tId);
    });

    linkElements = linkElements.data(
      visibleLinks,
      (d) =>
        `${typeof d.source === "object" ? d.source.id : d.source}->${
          typeof d.target === "object" ? d.target.id : d.target
        }`
    );
    linkElements.exit().remove();
    const linkEnter = linkElements
      .enter()
      .append("line")
      .attr("stroke", (d) => {
        const tId = typeof d.target === "object" ? d.target.id : d.target;
        const targetNode = nodesData.find((n) => n.id === tId);
        return targetNode && targetNode.type === "word" ? targetNode.color : "#3b4256";
      })
      .attr("stroke-width", 2);
    linkElements = linkEnter.merge(linkElements);

    nodeElements = nodeElements.data(visibleNodes, (d) => d.id);
    nodeElements.exit().remove();
    const nodeEnter = nodeElements
      .enter()
      .append("g")
      .call(makeDrag(simulation))
      .on("dblclick", toggleNodeChildren);

    nodeEnter
      .append("circle")
      .attr("class", "hold-ring")
      .attr("fill", "none")
      .attr("stroke", (d) => d.color || "#38bdf8")
      .attr("stroke-width", 3.5)
      .style("opacity", 0.72)
      .style("pointer-events", "none");

    nodeEnter
      .append("circle")
      .attr("class", "main-circle")
      .attr("fill", "#151822")
      .attr("stroke", (d) => (d.type === "core" ? "#f59e0b" : d.color || "#38bdf8"))
      .style("cursor", (d) => (d.type === "core" ? "pointer" : "grab"));

    nodeEnter
      .append("text")
      .attr("class", "node-label")
      .attr("text-anchor", "middle")
      .style("font-weight", "700")
      .style("pointer-events", "none")
      .attr("fill", "#ffffff");

    nodeElements = nodeEnter.merge(nodeElements);

    nodeElements
      .select(".main-circle")
      .attr("r", (d) => (d.type === "core" ? 50 : 31) * globalNodeScale)
      .attr("stroke-width", (d) => (d.type === "core" ? 4 : 2.2) * globalNodeScale);

    nodeElements
      .select(".hold-ring")
      .attr("r", (d) => (d.type === "core" ? 58 : 38) * globalNodeScale)
      .attr("stroke-dasharray", (d) => 2 * Math.PI * ((d.type === "core" ? 58 : 38) * globalNodeScale))
      .attr("stroke-dashoffset", (d) => 2 * Math.PI * ((d.type === "core" ? 58 : 38) * globalNodeScale));

    nodeElements
      .select(".node-label")
      .text((d) => d.label)
      .attr("dy", 4.5 * globalNodeScale)
      .style("font-size", (d) => `${(d.type === "core" ? 15 : 12) * globalNodeScale}px`);

    simulation
      .force("link")
      .distance((d) => (d.source.type === "core" ? 125 : 74) * globalNodeScale * globalTension);
    simulation
      .force("charge")
      .strength((d) => (d.type === "core" ? -1050 : -320) * globalNodeScale * globalRepulsion);
    simulation
      .force("collide")
      .radius((d) => (d.type === "core" ? 50 : 31) * globalNodeScale + 14);

    simulation.nodes(visibleNodes);
    simulation.force("link").links(visibleLinks);
    simulation.alpha(0.9).restart();
  }

  function resetBoard() {
    clearFoldTimers();
    nodesData = [
      {
        id: "Sys.Core",
        type: "core",
        label: "שורש",
        color: "#f59e0b",
        fx: window.innerWidth / 2,
        fy: window.innerHeight / 2,
      },
    ];
    linksData = [];
    updateGraph();
  }

  function spawnCompiledWord(wordEntry, rootRecord = null) {
    if (!wordEntry) return;
    const wordColor = PATTERN_COLORS[wordEntry.basePattern] || wordEntry.patternColor || "#f59e0b";
    const catId = wordEntry.categoryId || "Extended Root Matrix";
    const catColor = CATEGORY_COLORS[catId] || wordColor;
    const gateId = wordEntry.gateId || "Loanwords & Stems";
    const gateInfo = getGateInfo(gateId);
    const rootId = wordEntry.root;
    const wordNodeId = `${wordEntry.id}-${Date.now()}`;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const jiggle = () => (Math.random() - 0.5) * 34;

    let catNode = nodesData.find((n) => n.id === catId);
    if (!catNode) {
      catNode = {
        id: catId,
        type: "category",
        label: catId.replace(/\s*\([^)]*\)/, ""),
        fullCategory: catId,
        color: catColor,
        x: cx + jiggle(),
        y: cy + jiggle(),
        hidden: false,
      };
      nodesData.push(catNode);
      linksData.push({ source: "Sys.Core", target: catId });
    } else {
      catNode.hidden = false;
    }

    let gateNode = nodesData.find((n) => n.id === gateId);
    if (!gateNode) {
      gateNode = {
        id: gateId,
        type: "gate",
        label: gateId,
        gateInfo,
        color: catColor,
        x: cx + jiggle(),
        y: cy + jiggle(),
        hidden: false,
      };
      nodesData.push(gateNode);
      linksData.push({ source: catId, target: gateId });
    } else {
      gateNode.hidden = false;
    }

    let rootNode = nodesData.find((n) => n.id === rootId);
    if (!rootNode) {
      rootNode = {
        id: rootId,
        type: "tri",
        label: rootRecord?.hebrew || rootId,
        rootDefinition: rootRecord?.definition || wordEntry.rootDefinition || wordEntry.targetTranslation,
        arity: wordEntry.rootArity || 3,
        color: wordColor,
        x: cx + jiggle(),
        y: cy + jiggle(),
        hidden: false,
      };
      nodesData.push(rootNode);
      linksData.push({ source: gateId, target: rootId });
    } else {
      rootNode.hidden = false;
    }

    nodesData.push({
      id: wordNodeId,
      type: "word",
      label: wordEntry.hebrewNiqqud || wordEntry.targetHebrew,
      color: wordColor,
      entry: wordEntry,
      x: cx + jiggle(),
      y: cy + jiggle(),
      hidden: false,
    });
    linksData.push({ source: rootId, target: wordNodeId });

    updateGraph();
    emitTrace("graph", "ui", "spawnCompiledWord", { id: wordEntry.id, gateId });

    foldTimers.push(
      setTimeout(() => {
        setChildrenHidden(rootId, true);
        updateGraph();
      }, 2600),
      setTimeout(() => {
        setChildrenHidden(catId, true);
        updateGraph();
      }, 3000)
    );
  }

  function setPhysics({ tension, repulsion, nodeScale } = {}) {
    if (typeof tension === "number") globalTension = tension;
    if (typeof repulsion === "number") globalRepulsion = repulsion;
    if (typeof nodeScale === "number") globalNodeScale = nodeScale;
    updateGraph();
  }

  function renderMastergraph(vocabData, masterLexiconIds = []) {
    const mSvg = d3.select(masterSvgSelector);
    mSvg.selectAll("*").remove();
    mSvg
      .append("rect")
      .attr("width", "100%")
      .attr("height", "100%")
      .style("fill", "none")
      .style("pointer-events", "all");
    const mContainer = mSvg.append("g");
    mSvg
      .call(d3.zoom().scaleExtent([0.1, 4]).on("zoom", (e) => mContainer.attr("transform", e.transform)))
      .on("dblclick.zoom", null);

    const unlockedSet = new Set(masterLexiconIds);
    const masteredWords = vocabData.filter((v) => unlockedSet.has(v.id) || unlockedSet.has(v.targetWord));

    const mNodes = [{ id: "HebrewCore", label: "שורש", type: "core", color: "#f59e0b" }];
    const mLinks = [];
    const seen = new Set(["HebrewCore"]);

    for (const w of masteredWords) {
      const catId = w.categoryId || "Extended Root Matrix";
      const gateId = w.gateId || "Loanwords & Stems";
      const rootId = `mroot_${w.root}`;
      const wordId = `mword_${w.id}`;
      const catColor = CATEGORY_COLORS[catId] || "#f59e0b";
      const wordColor = PATTERN_COLORS[w.basePattern] || catColor;

      if (!seen.has(catId)) {
        seen.add(catId);
        mNodes.push({ id: catId, label: catId.replace(/\s*\([^)]*\)/, ""), fullCategory: catId, type: "category", color: catColor });
        mLinks.push({ source: "HebrewCore", target: catId });
      }
      if (!seen.has(gateId)) {
        seen.add(gateId);
        mNodes.push({ id: gateId, label: gateId, gateInfo: getGateInfo(gateId), type: "gate", color: catColor });
        mLinks.push({ source: catId, target: gateId });
      }
      if (!seen.has(rootId)) {
        seen.add(rootId);
        mNodes.push({ id: rootId, label: w.root, rootDefinition: w.rootDefinition, arity: w.rootArity, type: "tri", color: catColor });
        mLinks.push({ source: gateId, target: rootId });
      }
      if (!seen.has(wordId)) {
        seen.add(wordId);
        mNodes.push({ id: wordId, label: w.hebrewNiqqud, entry: w, type: "word", color: wordColor });
        mLinks.push({ source: rootId, target: wordId });
      }
    }

    if (masterSimulation) masterSimulation.stop();
    masterSimulation = d3
      .forceSimulation(mNodes)
      .velocityDecay(0.84)
      .force("link", d3.forceLink(mLinks).id((d) => d.id).distance((d) => (d.source.type === "core" ? 210 : 105)))
      .force("charge", d3.forceManyBody().strength((d) => (d.type === "core" ? -2400 : -650)))
      .force("collide", d3.forceCollide().radius((d) => (d.type === "core" ? 56 : 36)).iterations(2))
      .force("center", d3.forceCenter(window.innerWidth / 2, window.innerHeight / 2));

    const link = mContainer
      .append("g")
      .selectAll("line")
      .data(mLinks)
      .enter()
      .append("line")
      .attr("stroke", "#3b4256")
      .attr("stroke-width", 2);

    const node = mContainer
      .append("g")
      .selectAll("g")
      .data(mNodes)
      .enter()
      .append("g")
      .style("cursor", "pointer")
      .on("click", (_, d) => onInspectNode(d))
      .call(
        d3
          .drag()
          .on("start", (event, d) => {
            if (!event.active) masterSimulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            if (!event.active) masterSimulation.alphaTarget(0);
            if (d.type !== "core") {
              d.fx = null;
              d.fy = null;
            }
          })
      );

    node
      .append("circle")
      .attr("r", (d) => (d.type === "core" ? 54 : d.type === "category" ? 38 : 32))
      .attr("fill", "#151822")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 2.8);

    node
      .append("text")
      .text((d) => d.label)
      .attr("text-anchor", "middle")
      .attr("dy", 5)
      .style("font-size", "13px")
      .style("font-weight", "700")
      .style("fill", "#ffffff")
      .style("pointer-events", "none");

    masterSimulation.on("tick", () => {
      link
        .attr("x1", (d) => d.source.x)
        .attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x)
        .attr("y2", (d) => d.target.y);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });

    emitTrace("graph", "ui", "renderMastergraph", { unlockedWords: masteredWords.length });
    return masteredWords.length;
  }

  function stopMastergraph() {
    if (masterSimulation) masterSimulation.stop();
  }

  window.addEventListener("resize", () => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const core = nodesData.find((n) => n.type === "core");
    if (core) {
      core.fx = cx;
      core.fy = cy;
    }
    simulation.force("center", d3.forceCenter(cx, cy));
    simulation.alpha(0.3).restart();
  });

  return {
    resetBoard,
    spawnCompiledWord,
    setPhysics,
    renderMastergraph,
    stopMastergraph,
  };
}

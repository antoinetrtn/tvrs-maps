import "./GameDataPanel.css";

import { Home } from "pixelarticons/react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getThemeRegionColorLabel } from "../config/designSystem";
import { GAME_REGIONS } from "../config/gameConfig";
import { useTranslation } from "../config/i18n";
import { getPanelData, normalizeString } from "../utils/utils";
import GameDataPanelRow from "./GameDataPanelRow";
import LearnModeToggles from "./LearnModeToggles";
import Button from "./ui/Button";
import PanelCloseButton from "./ui/PanelCloseButton";
import TextField from "./ui/TextField";

const GameDataPanel = ({
  dataMap,
  foundList = [],
  selectedCountry,
  onSelectCountry,
  onClose,
  onGoHome,
  mode,
  lang = "fr",
  isGameOver = false,
  revealAll = false,
  variant = "side",
  title,
  score,
  total,
  searchQuery: controlledSearch,
  onSearchChange,
  showSearch = true,
  isLearnMode = false,
  learnSubMode,
  onLearnSubModeChange,
  allowDeselect = true,
}) => {
  const t = useTranslation(lang);
  const scrollContainerRef = useRef(null);
  const [localSearch, setLocalSearch] = useState("");
  const searchQuery = controlledSearch ?? localSearch;
  const setSearchQuery = onSearchChange ?? setLocalSearch;

  const colors = useMemo(() => {
    const res = {};
    GAME_REGIONS.forEach((r) => {
      res[r] = getThemeRegionColorLabel(r);
    });
    return res;
  }, []);

  const { rowsByRegion, CONTINENT_ORDER } = useMemo(
    () =>
      getPanelData({
        dataMap,
        foundList,
        lang,
        mode,
        revealAll: revealAll || isLearnMode,
      }),
    [dataMap, foundList, lang, mode, revealAll, isLearnMode]
  );

  const normalizedQuery = normalizeString(searchQuery);

  const filteredRegions = useMemo(() => {
    if (!normalizedQuery) return rowsByRegion;

    const filtered = {};
    Object.entries(rowsByRegion).forEach(([region, rows]) => {
      const matches = rows.filter(
        (row) =>
          normalizeString(row.name).includes(normalizedQuery) ||
          normalizeString(row.sublabel || "").includes(normalizedQuery)
      );
      if (matches.length > 0) filtered[region] = matches;
    });
    return filtered;
  }, [rowsByRegion, normalizedQuery]);

  const regionsToRender = useMemo(() => {
    const ordered = [...CONTINENT_ORDER];
    Object.keys(rowsByRegion).forEach((region) => {
      if (!ordered.includes(region)) ordered.push(region);
    });
    return ordered.filter((region) => filteredRegions[region]?.length);
  }, [CONTINENT_ORDER, rowsByRegion, filteredRegions]);

  const handleRowClick = useCallback(
    (key) => {
      onSelectCountry?.(allowDeselect && key === selectedCountry ? null : key);
    },
    [onSelectCountry, selectedCountry, allowDeselect]
  );

  useEffect(() => {
    if (!selectedCountry || !scrollContainerRef.current) return;
    const row = scrollContainerRef.current.querySelector(`[data-country-key="${selectedCountry}"]`);
    row?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [selectedCountry]);

  const resolvePanelTitle = () => {
    if (title) return title;
    if (isGameOver) return t("game_over");
    if (isLearnMode) return t("mode_learn");
    return t("progress_title");
  };

  const panelTitle = resolvePanelTitle();

  const scoreLabel =
    !isLearnMode && score !== undefined && total !== undefined ? `${score}/${total}` : null;

  return (
    <aside
      className={`game-data-panel tvrs-panel ${variant} ${isLearnMode ? "learn-mode" : ""} ${isGameOver ? "is-game-over" : ""}`}
      aria-label={panelTitle}
    >
      <header className="data-panel-header tvrs-panel-head">
        <div className="data-panel-title-block">
          <h2 className="data-panel-title tvrs-title">{panelTitle}</h2>
          {scoreLabel && <span className="data-panel-score">{scoreLabel}</span>}
        </div>
        <div className="data-panel-header-actions">
          {onClose && <PanelCloseButton text label={t("close")} onClick={onClose} />}
        </div>
      </header>

      {isLearnMode && learnSubMode && onLearnSubModeChange && (
        <div className="data-panel-toolbar">
          <LearnModeToggles
            learnSubMode={learnSubMode}
            onLearnSubModeChange={onLearnSubModeChange}
            lang={lang}
          />
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className={`data-panel-scroll scrollbar-styled ${showSearch ? "has-search" : ""}`}
      >
        {showSearch && (
          <div className="data-panel-search-sticky">
            <TextField
              variant="search"
              type="search"
              className="data-panel-search-input"
              placeholder={t("search_placeholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(event) => {
                if (
                  !isLearnMode ||
                  !normalizedQuery ||
                  event.key !== "Enter" ||
                  event.nativeEvent.isComposing
                )
                  return;
                const first = filteredRegions[regionsToRender[0]]?.[0];
                if (first) onSelectCountry?.(first.key);
              }}
              aria-label={t("search_placeholder")}
            />
          </div>
        )}

        <div className="data-panel-body">
          {regionsToRender.map((region) => {
            const rows = filteredRegions[region];
            if (!rows || rows.length === 0) return null;

            const regionLabel = t(`region_${region}`) || region;
            const color = colors[region] || "var(--accent)";
            const foundInRegion = rows.filter((r) => r.found).length;

            return (
              <section
                key={region}
                className="data-panel-region"
                style={{ "--region-color": color }}
              >
                <header className="data-panel-region-head">
                  <span className="data-panel-region-dot" />
                  <h3 className="data-panel-region-name">{regionLabel}</h3>
                  {!revealAll && !isLearnMode && (
                    <span className="data-panel-region-count">
                      {foundInRegion}/{rows.length}
                    </span>
                  )}
                </header>

                <div className="data-panel-table">
                  {rows.map((row) => (
                    <GameDataPanelRow
                      key={row.key}
                      row={row}
                      isSelected={row.key === selectedCountry}
                      mode={isLearnMode ? "learn" : mode}
                      onSelect={handleRowClick}
                      unrevealedLabel={t("unrevealed_placeholder")}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {isGameOver && onGoHome && (
        <div className="panel-footer data-panel-footer">
          <Button variant="primary" className="data-panel-footer-action" onClick={onGoHome}>
            <Home width={16} height={16} />
            {t("home")}
          </Button>
        </div>
      )}
    </aside>
  );
};

export default React.memo(GameDataPanel);

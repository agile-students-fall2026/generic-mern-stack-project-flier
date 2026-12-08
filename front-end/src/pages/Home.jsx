import { useState } from "react";
import FlyerCarousel from "../components/FlyerCarousel";
import { useFlyers } from "../hooks/useFlyers";
import { useFavorites } from "../hooks/useFavorites";
import { FLYER_CATEGORIES } from "../constants/flyerCategories";
import filterIcon from "../assets/filter-list-black-40px.svg";

export default function Home() {
  const {
    flyers,
    loading,
    error,
    currFilter,
    setFilter,
  } = useFlyers();
  const {
    favoriteIds,
    loading: favoritesLoading,
    error: favoritesError,
  } = useFavorites();
  const [filtersOpen, setFiltersOpen] = useState(false);

  function selectCategory(category) {
    setFilter((current) => (current === category ? "" : category));
  }

  return (
    <div className="flex flex-col bg-(--parchment) h-full w-full pb-28 rounded-4xl p-8 gap-6 inset-shadow-sm shadow-[0px_-3px_8px_color-mix(in_srgb,var(--soft-black)_25%,transparent)] mt-3">
      <FlyerCarousel
        category="today"
        flyers={flyers}
        loading={loading}
        error={error}
        headerAction={(
          <button
            type="button"
            aria-label={filtersOpen ? "Hide category filters" : "Show category filters"}
            aria-expanded={filtersOpen}
            aria-controls="home-category-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className="flex items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-(--nyu-indigo)"
          >
            <img src={filterIcon} alt="" aria-hidden="true" />
          </button>
        )}
        headerContent={(
          <div id="home-category-filters" hidden={!filtersOpen} className="flex flex-wrap gap-2 pb-2" role="group" aria-label="Filter flyers by category">
            <button
              type="button"
              aria-pressed={!currFilter}
              onClick={() => setFilter("")}
              className={`body-copy rounded-xl px-4 py-2 ${!currFilter ? "bg-(--nyu-indigo) text-(--paper)" : "bg-(--paper) text-(--soft-black) shadow-sm"}`}
            >
              All
            </button>
            {FLYER_CATEGORIES.map((category) => {
              const selected = currFilter === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectCategory(category)}
                  className={`body-copy rounded-xl px-4 py-2 ${selected ? "bg-(--nyu-indigo) text-(--paper)" : "bg-(--paper) text-(--soft-black) shadow-sm"}`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      />
      <FlyerCarousel
        category="forYou"
        flyers={flyers}
        loading={loading || favoritesLoading}
        error={error || favoritesError}
        followedOrganizationIds={favoriteIds}
      />
      <FlyerCarousel category="new" flyers={flyers} loading={loading} error={error} />
    </div>
  );
}

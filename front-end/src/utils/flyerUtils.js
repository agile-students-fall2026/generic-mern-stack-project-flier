// used for home page rendering: splits flyers into "Newly Added", "For You", and "Today's Events"
export function getFlyersBySection(category, flyers, followedOrganizationIds = []) {
  const today = new Date();

  switch (category) {
    case "today":
      // use toDateString to ignore hours & minutes
      return flyers.filter((flyer) => new Date(flyer.starts_at).toDateString() === today.toDateString());
    case "forYou":
      return flyers.filter((flyer) =>
        followedOrganizationIds.some((id) => String(id) === String(flyer.organizationId))
      );
    case "new":
<<<<<<< HEAD
      // displays up to 10 new flyers, most recently posted first (createdAt comes from MongoDB timestamps)
      return [...flyers]
        .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
        .slice(0, 10);
=======
      // Displays up to 10 flyers, newest creation timestamp first.
      return [...flyers].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0,10);
>>>>>>> 8b9359fd80a4adae17d602a1e0420b1fd83b5834
    case "calendar":
      return flyers;
    default:
      return [];
  }
}

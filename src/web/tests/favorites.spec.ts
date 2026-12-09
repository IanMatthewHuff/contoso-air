import { test, expect } from "@playwright/test";

test("favorites persist and quick links preselect the flight destination", async ({
  page,
}) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Save Hawaii to favorites" }).click();

  const favorites = page.getByRole("region", {
    name: "Your favorite destinations",
  });
  const searchLink = favorites.getByRole("link", {
    name: "Search flights to Hawaii",
  });
  await expect(searchLink).toBeVisible();

  await page.reload();
  await expect(searchLink).toBeVisible();

  await searchLink.click();
  await expect(page).toHaveURL(/\/book\?to=HNL$/);
  await expect(page.locator("#to")).toHaveValue("HNL");

  await page.goto("/");
  const savedFavorites = page.getByRole("region", {
    name: "Your favorite destinations",
  });
  await savedFavorites
    .getByRole("button", { name: "Remove Hawaii from favorites" })
    .click();
  await expect(
    savedFavorites.getByText(
      "Save a destination with the heart button to keep it here.",
    ),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("region", { name: "Your favorite destinations" }).getByRole(
      "link",
      { name: "Search flights to Hawaii" },
    ),
  ).toHaveCount(0);
});

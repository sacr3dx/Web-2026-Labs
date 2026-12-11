import { expect, test } from "@playwright/test"

test("signs in and manages a note through the browser", async ({
  page,
}) => {
  await page.goto("/notes")
  await expect(page).toHaveURL(/\/login$/)
  await page
    .getByPlaceholder("Email")
    .fill("e2e@example.com")
  await page
    .getByPlaceholder("Password")
    .fill("e2e-password")
  await page.getByPlaceholder("Password").blur()
  await page.getByRole("button", { name: "Login" }).click()
  await expect(page).toHaveURL(/\/notes$/)

  await page
    .getByRole("link", { name: "Create Note" })
    .click()
  await page
    .getByPlaceholder("Title")
    .fill("E2E shopping list")
  await page
    .getByPlaceholder("Description")
    .fill("Buy bread")
  await page
    .getByPlaceholder("Tags (comma separated)")
    .fill("home, errands")
  await page
    .getByPlaceholder("Tags (comma separated)")
    .blur()
  await page
    .getByRole("button", { name: "Add Note" })
    .click()
  await expect(page).toHaveURL(/\/notes$/)

  const search = page.getByPlaceholder("Search")
  await expect(
    page.getByRole("heading", { name: "E2E shopping list" })
  ).toBeVisible()
  await search.fill("no matching notes")
  await expect(
    page.getByText("You have no notes yet")
  ).toBeVisible()
  await search.fill("shopping")
  await page
    .getByRole("heading", { name: "E2E shopping list" })
    .click()
  await expect(
    page.getByText("Buy bread", { exact: true })
  ).toBeVisible()
  await page
    .getByRole("link", { name: "Edit Note" })
    .click()
  await page
    .getByPlaceholder("Title")
    .fill("E2E weekend list")
  await page
    .getByPlaceholder("Description")
    .fill("Buy bread and milk")
  await page
    .getByRole("button", { name: "Save Note" })
    .click()
  await expect(
    page.getByText("Buy bread and milk", { exact: true })
  ).toBeVisible()

  await page
    .getByRole("link", { name: "Back to notes" })
    .click()
  await expect(
    page.getByRole("heading", { name: "E2E weekend list" })
  ).toBeVisible()
  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === "DELETE" &&
      response.ok()
  )
  await page.getByRole("button", { name: "Delete" }).click()
  await deleted
  await page.reload()
  await expect(
    page.getByText("You have no notes yet")
  ).toBeVisible()

  await page.getByRole("button", { name: "Logout" }).click()
  await expect(page).toHaveURL(/\/login$/)
})

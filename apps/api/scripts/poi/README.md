# Trusted places for issue 58

[Records](records.json) keep the source URL, one-based row, date checked, normalized name, address, kind, region and menu. [Locations](locations.json) uses the same record key. The key comes from kind, name and address so reordering a file cannot move a decision to another restaurant.

## Hanoi batch checked on 30 December 2026

| Source | Rows | Linked | Review |
| --- | ---: | ---: | ---: |
| [Restaurant list](https://github.com/user-attachments/files/36173953/danh_sach_quan_an.json) | 20 | 5 | 15 |
| [ShopeeFood Hanoi page 1](https://github.com/user-attachments/files/36814622/shopeefood_hanoi_page1.json) | 25 | 1 | 24 |

The 45 rows contain 1,090 menu entries. Keep price labels verbatim, including approximations, serving sizes and discounts. The check date refers to reading the supplied file and matching the address. It does not establish that a restaurant still charges those prices. No source establishes rights to republish the embedded images. All 45 image rights are marked unverified and the images are excluded.

The six links are Meat Plus Hồ Tây, Nhà Hàng Tùng Sing, Nollowa Chicken, Night BBQ, Kuroi Sushi and Fresh Garden. For example, Meat Plus matches both the name and 73 Trích Sài in Hanoi. The user-supplied Fresh Garden name retains the street suffix omitted by Goong. The other rows have multiple candidates or insufficient agreement. The restaurant at 12 Nam Ngư cannot inherit a café's identity just because their addresses match.

## Review a location

Run `node apps/api/scripts/collect-pois.cjs --check` from the repository root. Open `.local/poi-review.json` for the source rows alongside their candidate names, addresses and IDs. Keep the row in review until evidence identifies the establishment.

1. Check the business name, branch, full address, category and actual map position. A street number, building or chain name alone is insufficient.
2. Update the corresponding key in `locations.json`. A reviewed Goong link needs `status` set to `linked`, its exact Goong `id`, numeric `lat` and `lng`, and `evidence` describing the verification and date. List verified alternate IDs for this same branch in `aliases` with a separate ID and evidence for each. Keep ambiguous rows in `review`. Only use `independent` after confirming there is no matching business and verifying the coordinates separately. Include the coordinates and evidence. ViVu assigns the ID from the import key.
3. Run the check again and restart the API to load the verified set. The authenticated map endpoints read the reviewed data directly. Run `npm run catalog:seed -w @vivu/api` against a migrated development database to include the places in catalog filters. Repeated seeds reuse provider IDs. The seed hides previously imported trusted rows that are no longer verified and preserves their historical IDs.

## Repeat the collection

- Save both original attachments under their original filenames in the ignored root `.local` folder. Run `node apps/api/scripts/collect-pois.cjs --import` to rebuild the original batch. This refuses to drop other existing locations.
- Use `node apps/api/scripts/collect-pois.cjs --append path/to/places.json https://example.org/source` with a JSON array of new places and the actual source URL. Each row needs `kind` (RESTAURANT, HOTEL or DESTINATION), `name`, `address` and `region`. Use `priceLabel` for a nightly rate or ticket including currency and unit. For menus use an array of category, name and price strings. Only use `imageRights` set to `permitted` with documented permission and a photo object containing an HTTPS URL and credit.
- Build the API and run `node apps/api/scripts/collect-pois.cjs --lookup` with a server-side Goong key. This consumes API quota. It writes proposals to `.local/poi-candidates.json` and leaves decisions untouched. Compare proposals against the checked-in file before copying verified decisions. Lookups use a Hanoi center, so verify other regions carefully. A failed lookup does not establish that a restaurant is absent.

## Review menu allergens

1. Include an optional `description` or `note` in each menu item. Vietnamese and English rules run offline during import, append, check and seed. An allergen named in a dish or description is evidence of a menu mention only. A menu may omit ingredients and kitchen cross-contact is always unknown.
2. For optional AI suggestions on public menus, build the API, configure its server-side OpenAI key and run `node apps/api/scripts/suggest-allergens.cjs` from the repository root. This sends dish names, notes, indexes and existing labels to the provider and uses API quota. Use `--sample` for one batch or `--resume` after an interruption on the same input. Inspect `.local/allergen-suggestions.json` and copy the full validated batch to `apps/api/scripts/poi/allergen-suggestions.json`. Keep this file for repeatable offline processing. Model suggestions must quote the dish and remain private until accepted.
3. Run `node apps/api/scripts/collect-pois.cjs --check`. Open `.local/allergen-review.json` and compare each flagged phrase with the dish, description and original source. Location review is separate. Dictionary ambiguities appear as possible mentions and never exclude a restaurant on their own.
4. Record decisions by ID in [allergen-decisions.json](allergen-decisions.json), for example `{"<id>":"accept","<another-id>":"reject"}`. Accept only with supporting evidence. Reject a false match. Leave unresolved IDs out. Rejecting a suggestion never establishes absence. Changes to the dish name, description, category or source invalidate previous decisions for that dish.
5. Repeat the check and inspect the remaining queue. Run `npm run db:migrate`, then `npm run catalog:seed -w @vivu/api` and restart the API with the same files. Seeding replaces the imported menu snapshot transactionally. Only verified locations can expose evidence in search or on the map.

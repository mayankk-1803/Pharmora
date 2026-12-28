# Medicine catalogue

Under Medicine Inventory → Catalogue, choose Add Medicine. Enter each active ingredient on its own line as `ingredient | positive decimal strength | measurement unit`. Owners supply all medicine details and prescription classifications. The system does not verify them.

Choose the smallest whole stock unit. Tablets and capsules may use a strip size. A box contains the stated number of strips, or base units when no strip is defined. Sealed contents such as `100 ml` or `20 g` describe the container. They never multiply stock. Leave unused pack levels blank.

The pharmacy-scoped unique identity combines normalized brand, sorted ingredients and strengths, manufacturer, form, unit, pack sizes and container contents. SKU, barcode and product ID are searchable metadata. Duplicate detection does not equate synonyms or convert strength units.

After saving, use Details to attach a private Cloudinary photo. Link the medicine to inventory once. Linking freezes the product identity and conversion factors. Use a new record for a different presentation. Archive the zero-stock inventory first, then its catalogue entry. Restore the catalogue entry before restoring its inventory.

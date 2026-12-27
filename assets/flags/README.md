# Country flag assets

The bundled 4:3 SVG flags are from [flag-icons](https://github.com/lipis/flag-icons), version 7.10.0. They are keyed by ISO 3166-1 alpha-2 country code and served locally from this project so country selectors do not rely on a third-party runtime CDN.

The shared selector data in `../../countries.js` contains the 249 official ISO 3166-1 alpha-2 entries plus Kosovo (`XK`). Every one of those 250 codes has a local flag asset here. Calling-code prefixes are stored separately per country code so shared prefixes such as `+1` remain distinguishable. The 243 available calling-code records were checked against the metadata in [libphonenumber-js 1.13.19](https://github.com/catamphetamine/libphonenumber-js).

The flag-icons project is distributed under the MIT License. See [LICENSE](LICENSE).

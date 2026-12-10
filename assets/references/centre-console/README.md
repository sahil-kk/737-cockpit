# Centre console reference sheet

## User seat reference (current authority)

Six screenshots supplied on 2026-10-08 are in `Seat/`, ordered by timestamp:
front-left, front, front-right, side, rear, rear-right. These supersede the older
generic IPECO seat references for visible construction/materials. They do not
provide calibrated physical dimensions or establish a production seat model.
See `docs/seat-and-homebuilder-airframe-audit.md` for comparisons and limitations.

## Aircraft photograph

`737-800-ata.jpg` — cockpit of ATA Boeing 737-800 N314TZ, photographed at Chicago Midway on 16 November 2006 by Nick Bartolotta.

Source: https://commons.wikimedia.org/wiki/File:Cockpit_of_Boeing_737-800,_ATA_Airlines_1.jpg

License: CC BY-SA 3.0 (also offered under GFDL on the source page).
https://creativecommons.org/licenses/by-sa/3.0/
Downloaded unchanged for visual reference; not used as a runtime texture.

## 2026-10-08 quadrant and seat sources

`737-homebuilder-measurements.pdf`: https://markuspilot.com/html/BOEING%20737%20MEASUREMENTS.pdf .
Recreational homebuilder reference, mixed measurements, stated accuracy about 10mm;
not an official Boeing drawing. See `docs/centre-console-component-audit.md` for
the particular dimensions used and remaining estimates.

`ipeco-seat-reference.jpg` and `ipeco-seat-photo.jpg`:
https://my737ng.com/hardware/boeing/ipeco-737-pilot-seat/ .
Diagram and seat photograph downloaded for inspection only; not runtime textures.
Diagram identifies a 737-500 seat, not a verified NG seat variant. Photo rights
remain with their respective owners; no redistribution license is asserted.

Observed layout: upper centre engine display; lower DU between the two sloped CDU bays; paired ivory thrust/reverse handles, side trim wheels; aft pedestal beyond the quadrant. The photograph does not establish physical dimensions.

## CDU layout/behavior cross-reference

https://aerocadet.com/cbts/pdf/B737NG-Flight_Management_and_Navigation.pdf

Search-indexed Controls and Indicators excerpts identify the legacy INIT REF / RTE / CLB / CRZ / DES function-key configuration and line-select operation. The separate FANS keypad is a different configuration. The first build uses the legacy arrangement; additional detailed photo matching remains part of the visual review.

## Centre display cross-reference

http://www.b737.org.uk/panelcentreinst.htm

Search-indexed NG section describes upper and lower centre display units and customer-selectable gauge layouts. Direct HTTPS retrieval was unavailable during this pass. This is a layout reference, not evidence for an exact airline display configuration.

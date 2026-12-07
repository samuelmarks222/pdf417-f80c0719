alter table public.site_settings
  alter column meta_title set default 'PDF417 Barcode Generator for USA & Canada | PDF417.LIVE',
  alter column meta_description set default 'Use PDF417.LIVE as an online PDF417 barcode generator for USA and Canada formats. Browse U.S. state and Canadian provincial formats, preview barcodes, and download PNGs. Code 128 is free.',
  alter column meta_keywords set default 'PDF417 barcode generator, barcode generator, USA barcode generator, Canada barcode generator, USA PDF417 generator, Canada PDF417 generator, AAMVA PDF417, U.S. state barcode formats, Canadian provincial barcode formats, Code 128 barcode generator',
  alter column hero_title set default 'PDF417 Barcode Generator for USA & Canada',
  alter column hero_description set default 'Create PDF417 barcode previews for USA and Canada formats. Explore U.S. state and Canadian provincial formats, review a preview, and export a PNG for educational and testing use.';

update public.site_settings
set meta_title = 'PDF417 Barcode Generator for USA & Canada | PDF417.LIVE',
    meta_description = 'Use PDF417.LIVE as an online PDF417 barcode generator for USA and Canada formats. Browse U.S. state and Canadian provincial formats, preview barcodes, and download PNGs. Code 128 is free.',
    meta_keywords = 'PDF417 barcode generator, barcode generator, USA barcode generator, Canada barcode generator, USA PDF417 generator, Canada PDF417 generator, AAMVA PDF417, U.S. state barcode formats, Canadian provincial barcode formats, Code 128 barcode generator',
    hero_title = 'PDF417 Barcode Generator for USA & Canada',
    hero_description = 'Create PDF417 barcode previews for USA and Canada formats. Explore U.S. state and Canadian provincial formats, review a preview, and export a PNG for educational and testing use.',
    updated_at = now()
where id = 1;

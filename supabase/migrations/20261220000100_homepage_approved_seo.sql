-- Align the seeded homepage with the approved SEO brief while preserving
-- unrelated administrator customizations.
update public.site_settings
set meta_title = 'US Driver''s License Barcode Generator | PDF417.LIVE',
    meta_description = 'PDF417.LIVE is an online PDF417 AAMVA barcode generator for creating and customizing US Driver''s License PDF417 barcodes. Simple, fast and easy to use.',
    meta_keywords = 'PDF417 barcode generator, US driver''s license barcode generator, PDF417 generator online, AAMVA PDF417 barcode, online PDF417 generator',
    hero_title = 'US Driver''s License Barcode Generator',
    hero_highlight = '',
    hero_description = 'Create and customize PDF417 AAMVA barcode data for US Driver''s License formats with PDF417.LIVE, an easy-to-use online barcode generation platform.'
where id = 1
  and (
    meta_title in (
      'PDF417 Barcode Generator for USA & Canada | PDF417.LIVE',
      'PDF417 Barcode Generator | AAMVA & U.S. States',
      'US Driver''s License Barcode Generator · PDF417.LIVE',
      'PDF417.LIVE – US Driver''s License Barcode Generator',
      'PDF417.LIVE – US Driver''s License PDF417 Barcode Generator'
    )
    or hero_title in ('PDF417 Barcode Generator for USA & Canada', 'Online PDF417 Barcode Generator', 'Build, preview, and download')
  );

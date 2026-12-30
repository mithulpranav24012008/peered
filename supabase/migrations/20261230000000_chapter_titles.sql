-- Wrong chapter titles in Hindi books (a unit's name, or text next to the title), and Vistas (English) paired with
-- Vitan (a Hindi reader): they are different books. New ingests get the same from data-overrides/chapter-titles.json
-- and src/lib/syllabus/titles.ts. Changes nothing in an empty database; safe to run twice.
begin;

create temporary table fixed_titles on commit drop as
  select * from (values
    ('jhss4', 1, 'सत्ता की साझेदारी'),
    ('lhps1', 7, 'वैश्वीकरण'),
    ('khsr2', 3, 'अनुवाद की प्रक्रिया'),
    ('lhgy3', 4, 'स्थानिक सूचना प्रौद्योगिकी'),
    ('lehh1', 1, 'कार्य, आजीविका तथा जीविका'),
    ('lehh1', 2, 'पोषण, खाद्य विज्ञान और प्रौद्योगिकी'),
    ('lehh1', 6, 'मानव विकास और परिवार अध्ययन'),
    ('lehh2', 1, 'वस्त्र और परिधान'),
    ('lehh2', 4, 'संसाधन प्रबंधन'),
    ('lehh2', 6, 'संचार एवं विस्तार'),
    ('lhbo1', 1, 'पुष्पी पादपों में लैंगिक प्रजनन'),
    ('lhbo1', 4, 'वंशागति तथा विविधता के सिद्धांत'),
    ('lhbo1', 7, 'मानव स्वास्थ्य तथा रोग'),
    ('lhbo1', 9, 'जैव प्रौद्योगिकी: सिद्धांत व प्रक्रम'),
    ('lhbo1', 11, 'जीव और समष्टियाँ'),
    ('lhbs2', 1, 'व्यावसायिक वित्त'),
    ('lhbs2', 2, 'विपणन'),
    ('lhbs2', 3, 'उपभोक्ता संरक्षण'),
    ('lhvt1', 1, 'सिल्वर वैडिंग'),
    ('lhvt1', 2, 'जूझ'),
    ('lhvt1', 3, 'अतीत में दबे पाँव'),
    ('lhhs2', 2, 'भक्ति-सूफ़ी परंपराएँ'),
    ('lhhs2', 3, 'एक साम्राज्य की राजधानी: विजयनगर')
  ) as t(book_code, chapter, title);

update public.chunks c set chapter_title = f.title
  from fixed_titles f where c.book_code = f.book_code and c.chapter = f.chapter and c.chapter_title is distinct from f.title;
update public.questions q set chapter_title = f.title
  from fixed_titles f where q.book_code = f.book_code and q.chapter = f.chapter and q.chapter_title is distinct from f.title;
update public.chunks set pair_book_code = null where book_code in ('levt1', 'lhvt1') and pair_book_code is not null;

update public.catalog_books b set entry = jsonb_set(b.entry, '{chapters}', (
  select jsonb_agg(
    ch
      || coalesce((select jsonb_build_object('title', f.title) from fixed_titles f where f.book_code = b.book_code and f.chapter = (ch ->> 'chapter')::int), '{}'::jsonb)
      || coalesce((select jsonb_build_object('pair_title', f.title) from fixed_titles f where f.book_code = b.entry ->> 'pair_book_code' and f.chapter = (ch ->> 'chapter')::int), '{}'::jsonb)
    order by ord)
  from jsonb_array_elements(b.entry -> 'chapters') with ordinality as x(ch, ord)))
  where exists (select 1 from fixed_titles f where f.book_code in (b.book_code, b.entry ->> 'pair_book_code'));
update public.catalog_books b set entry = jsonb_set(jsonb_set(b.entry, '{pair_book_code}', 'null'::jsonb), '{chapters}', (
  select jsonb_agg(ch || '{"pair_title": null}'::jsonb order by ord) from jsonb_array_elements(b.entry -> 'chapters') with ordinality as x(ch, ord)))
  where b.book_code in ('levt1', 'lhvt1');

commit;

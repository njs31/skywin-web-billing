-- Field app size groups for every product sold in more than one pack size (4 Dec 2026).
-- Generated from product names in the billing product list (code and pack size stripped, same name = one group).
-- Adds Blood 250 g and Yieldwin New 500 ml to the existing groups. Refuses to run twice.
BEGIN;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM field_variant_members WHERE product_id IN (1761,182,523,524,511,512,1577,647,648,646,197,196,617,618,621,622,1640,623,624,1488,1489,1490,1491,573,574,575,578,579,580,581,582,643,644,645,642,742,743,1325,86,87,1593,681,682,683,725,724,723,719,718,717,515,516,100,101,99,635,636,183,184,185,565,566,567,217,216,702,701,104,105,103,554,555,596,556,597,210,208,209,599,600,656,657,1660,1659,201,202,205,207,204,206,726,727,612,614,615,613,700,699,698,1293,1294,654,1639,1292,662,663,661,670,671,1498,1500,1501,1499,85,83,89,90,88,1502,1591,1503,1504,664,665,736,737,587,588,199,198,738,739,628,629,552,553,177,1495,496,495,494,1288,1287,1286,561,562,563,715,714,678,679,677,674,675,676,673,687,685,686,1568,1569,1144,708,707,706,705,704,695,694,733,732,194,195,193,697,696,188,189,187,1533,96,95,94,93,1134,1130,734,1326,667,668,713,712,711,357,356,293,1604,372,371,268,264,626,627,1704,1599,1686,1680,1679,1703,1702,1677,1678,1142,1246,1290,610,611,1574,521,522,519,520,570,571,572,693,692,691,690,1575,1576,728,729,630,631,632,638,639,640,637,1036,1035,1037,1034,731,730,1070,1069,559,560,213,211,557,558,710,709,722,721,1636,1105,1637,1113,1148,1605,1121,1606,1120,1607,1146,1608,1118,1609,1625,1109,1626,1110,1627,1112,1628,1111,1663,1603,1629,1107,1630,1115,1631,1114,1632,1117,1635,1634,1633,1116,1688,1584,1540,1638,1119,689,688,191,192,190,585,586,583,584,91,92,549,592)) THEN
    RAISE EXCEPTION 'Some of these products are already in a size group: nothing changed';
  END IF;
END $$;

-- Existing groups
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) VALUES (8, 549, '250 g', NULL, 1);
UPDATE field_variant_members SET sort_order = CASE product_id WHEN 548 THEN 0 WHEN 549 THEN 1 WHEN 550 THEN 2 WHEN 593 THEN 3 WHEN 594 THEN 4 END WHERE group_id = 8;
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) VALUES (3, 592, '500 ml', 'New', 3);
UPDATE field_variant_members SET sort_order = CASE product_id WHEN 533 THEN 0 WHEN 534 THEN 1 WHEN 535 THEN 2 WHEN 592 THEN 3 WHEN 536 THEN 4 END WHERE group_id = 3;

-- New groups
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('2,4 D MAIN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1761, '250 ml', NULL, 0), (182, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('AARUTAM LEMON FOLIAR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (523, '100 g', NULL, 0), (524, '250 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('AARUTAM PADDY SOIL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (511, '5 kg', NULL, 0), (512, '10 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ACEMAIN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1577, '100 g', NULL, 0), (647, '250 g', NULL, 1), (648, '500 g', NULL, 2), (646, '1 kg', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ADORA', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (197, '100 ml', NULL, 0), (196, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('AGADI SC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (617, '100 ml', NULL, 0), (618, '250 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('AGAS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (621, '25 g', NULL, 0), (622, '250 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('AMNON', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1640, '50 g', NULL, 0), (623, '100 g', NULL, 1), (624, '250 g', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BARAZIDE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1488, '50 ml', NULL, 0), (1489, '100 ml', NULL, 1), (1490, '250 ml', NULL, 2), (1491, '500 ml', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BASIYA BAG', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (573, '1 kg', NULL, 0), (574, '4 kg', NULL, 1), (575, '8 kg', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BASIYA BUCKET', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (578, '8 kg', NULL, 0), (579, '10 kg', NULL, 1), (580, '16 kg', NULL, 2), (581, '20 kg', NULL, 3), (582, '40 kg', NULL, 4)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BOREGAN SP', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (643, '100 g', NULL, 0), (644, '250 g', NULL, 1), (645, '500 g', NULL, 2), (642, '1 kg', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BORIS SUPER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (742, '200 ml', NULL, 0), (743, '400 ml', NULL, 1), (1325, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('BUMPER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (86, '250 ml', NULL, 0), (87, '500 ml', NULL, 1), (1593, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('CANNON', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (681, '100 ml', NULL, 0), (682, '250 ml', NULL, 1), (683, '500 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('CARTAP 50', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (725, '100 g', NULL, 0), (724, '250 g', NULL, 1), (723, '500 g', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('CHLORCRON', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (719, '100 ml', NULL, 0), (718, '250 ml', NULL, 1), (717, '500 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('COCONUT SOIL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (515, '1 kg', NULL, 0), (516, '10 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('CONTAF', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (100, '250 ml', NULL, 0), (101, '500 ml', NULL, 1), (99, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('COSAYR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (635, '30 ml', NULL, 0), (636, '60 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('COUNCIL ACTIVE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (183, '45 g', NULL, 0), (184, '60 g', NULL, 1), (185, '90 g', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('DEEP GEL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (565, '1 kg', NULL, 0), (566, '5 kg', NULL, 1), (567, '10 kg', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ERAZE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (217, '500 ml', NULL, 0), (216, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('FIGHTER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (702, '250 ml', NULL, 0), (701, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('FUJIONE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (104, '250 ml', NULL, 0), (105, '500 ml', NULL, 1), (103, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('GOLDEN HEART', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (554, '100 g', NULL, 0), (555, '500 g', NULL, 1), (596, '500 g', 'New', 2), (556, '1 kg', NULL, 3), (597, '1 kg', 'New', 4)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('GREEN LABEL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (210, '100 ml', NULL, 0), (208, '200 ml', NULL, 1), (209, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('GROGREEN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (599, '1 kg', NULL, 0), (600, '5 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('HERCULES', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (656, '50 g', NULL, 0), (657, '250 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('HIFI THERMOS 1 PCS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1660, '350 ml', NULL, 0), (1659, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('HIJACK SUPER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (201, '1 L', NULL, 0), (202, '5 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('HIJACK', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (205, '250 ml', NULL, 0), (207, '500 ml', NULL, 1), (204, '1 L', NULL, 2), (206, '5 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('KINSTA SC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (726, '30 ml', NULL, 0), (727, '60 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LAMDEX', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (612, '100 ml', NULL, 0), (614, '250 ml', NULL, 1), (615, '500 ml', NULL, 2), (613, '1 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LAMKILL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (700, '250 ml', NULL, 0), (699, '500 ml', NULL, 1), (698, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LETHAL 20% EC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1293, '500 ml', NULL, 0), (1294, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LETHAL 20% TC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (654, '500 ml', NULL, 0), (1639, '1 L', NULL, 1), (1292, '5 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LETHAL SUPER 505EC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (662, '250 ml', NULL, 0), (663, '500 ml', NULL, 1), (661, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('LETHAL TC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (670, '500 ml', NULL, 0), (671, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('MACOBAN-C', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1498, '20 g', NULL, 0), (1500, '100 g', NULL, 1), (1501, '250 g', NULL, 2), (1499, '500 g', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('MAINEX SC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (85, '500 ml', NULL, 0), (83, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('MASS PLUS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (89, '250 ml', NULL, 0), (90, '500 ml', NULL, 1), (88, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('MASTERCOP', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1502, '200 ml', NULL, 0), (1591, '400 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('METRIAGAN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1503, '250 g', NULL, 0), (1504, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('MISSION SC', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (664, '30 ml', NULL, 0), (665, '60 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('NAGATA', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (736, '250 ml', NULL, 0), (737, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('NEER NITHI', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (587, '5 kg', NULL, 0), (588, '10 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('NOVLECT', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (199, '250 ml', NULL, 0), (198, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ODIS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (738, '250 g', NULL, 0), (739, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ORAMITE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (628, '250 ml', NULL, 0), (629, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PAAR KADAL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (552, '500 g', NULL, 0), (553, '1 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PADIWIX', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (177, '600 ml', NULL, 0), (1495, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PLASTIC MILK CAN WITH LID', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (496, '5 L', NULL, 0), (495, '20 L', NULL, 1), (494, '30 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PLETHORA', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1288, '50 ml', NULL, 0), (1287, '100 ml', NULL, 1), (1286, '350 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('POOMALAI', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (561, '100 ml', NULL, 0), (562, '250 ml', NULL, 1), (563, '500 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PRABAL PLUS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (715, '250 ml', NULL, 0), (714, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PROFEX SUPER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (678, '250 ml', NULL, 0), (679, '500 ml', NULL, 1), (677, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('PROFEX', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (674, '100 ml', NULL, 0), (675, '250 ml', NULL, 1), (676, '500 ml', NULL, 2), (673, '1 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('QUICK 50%SP', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (687, '100 g', NULL, 0), (685, '500 g', NULL, 1), (686, '1 kg', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RALWET 75', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1568, '100 ml', NULL, 0), (1569, '250 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RATNA FOS PLUS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1144, '100 ml', NULL, 0), (708, '250 ml', NULL, 1), (707, '500 ml', NULL, 2), (706, '1 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RATNA PHATE PLUS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (705, '250 g', NULL, 0), (704, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RATNA STAR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (695, '250 g', NULL, 0), (694, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('REEVA 5', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (733, '500 ml', NULL, 0), (732, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RICESTAR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (194, '250 ml', NULL, 0), (195, '500 ml', NULL, 1), (193, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ROCK', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (697, '250 ml', NULL, 0), (696, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ROUNDUP', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (188, '250 ml', NULL, 0), (189, '500 ml', NULL, 1), (187, '1 L', NULL, 2), (1533, '5 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('RUUF', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (96, '100 g', NULL, 0), (95, '250 g', NULL, 1), (94, '500 g', NULL, 2), (93, '1 kg', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('S AA-7 DOLICUS BEANS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1134, '5 g', NULL, 0), (1130, '10 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SEDNA', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (734, '500 ml', NULL, 0), (1326, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SHARP', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (667, '20 g', NULL, 0), (668, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SHOLEY', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (713, '30 ml', NULL, 0), (712, '60 ml', NULL, 1), (711, '150 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SI COSTA THERMOS JONY', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (357, '300 ml', NULL, 0), (356, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SI MARINA STEEL KETTLE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (293, '900 ml', NULL, 0), (1604, '1100 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SI PORTABLE FOOD CONTAINER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (372, '300 ml', NULL, 0), (371, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SI PURE WATER BTL LOOSE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (268, '700 ml', NULL, 0), (264, '900 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SIGALIT', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (626, '120 g', NULL, 0), (627, '250 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SN BENDI (AA)', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1704, '25 g', NULL, 0), (1599, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SN BLACK GRAM VPN 8', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1686, '500 g', NULL, 0), (1680, '1 kg', NULL, 1), (1679, '4 kg', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SN CLUSTER BEANS', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1703, '10 g', NULL, 0), (1702, '100 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SN FODDER SORGHUM', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1677, '500 g', NULL, 0), (1678, '1 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SOLAIVANAM', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1142, '10 kg', NULL, 0), (1246, '50 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SUCKGAN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1290, '5 g', NULL, 0), (610, '100 g', NULL, 1), (611, '250 g', NULL, 2), (1574, '500 g', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SUNMAC PADDY FOLIYAR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (521, '250 g', NULL, 0), (522, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SUNMAC VEG', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (519, '250 g', NULL, 0), (520, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SUNWIN DRIP SPECIAL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (570, '5 L', NULL, 0), (571, '10 L', NULL, 1), (572, '25 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SUPER PREMIUM', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (693, '100 ml', NULL, 0), (692, '250 ml', NULL, 1), (691, '500 ml', NULL, 2), (690, '1 L', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('SYSCON', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1575, '500 g', NULL, 0), (1576, '1 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TAFGOR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (728, '100 ml', NULL, 0), (729, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TAKAF', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (630, '100 ml', NULL, 0), (631, '250 ml', NULL, 1), (632, '500 ml', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TAPUZ', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (638, '100 g', NULL, 0), (639, '250 g', NULL, 1), (640, '500 g', NULL, 2), (637, '1 kg', NULL, 3)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TASTY LUNCH BOX BLUE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1036, '800 ml', NULL, 0), (1035, '1000 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TASTY LUNCH BOX RED', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1037, '800 ml', NULL, 0), (1034, '1000 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TATAMIDA', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (731, '50 ml', NULL, 0), (730, '250 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TERMITE', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1070, '100 ml', NULL, 0), (1069, '250 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('THANGAPASPAM', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (559, '100 g', NULL, 0), (560, '250 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('TWISTER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (213, '400 ml', NULL, 0), (211, '1 L', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VAIRAM', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (557, '250 g', NULL, 0), (558, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VINASH', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (710, '100 ml', NULL, 0), (709, '250 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VISION', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (722, '250 ml', NULL, 0), (721, '500 ml', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS ARAIKEERAI', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1636, '25 g', NULL, 0), (1105, '1 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS BITTER GOURD LONG', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1637, '5 g', NULL, 0), (1113, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS BOTTLE GOURD KUNDU', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1148, '5 g', NULL, 0), (1605, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS BOTTLE GOURD LENGTH', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1121, '5 g', NULL, 0), (1606, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS BRINJAL', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1120, '5 g', NULL, 0), (1607, '25 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS CHILLI K-2', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1146, '5 g', NULL, 0), (1608, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS CUCUMBER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1118, '5 g', NULL, 0), (1609, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS DRUMSTICK', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1625, '5 g', NULL, 0), (1109, '100 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS KODI AVARAI BELT', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1626, '10 g', NULL, 0), (1110, '200 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS KODI AVARAI KOZHI', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1627, '10 g', NULL, 0), (1112, '200 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS KODI AVARAI YANAI KADHU', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1628, '25 g', NULL, 0), (1111, '200 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS MOLAIKEERAI - CO - 1', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1663, '25 g', NULL, 0), (1603, '1 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS PALAKEEERAI', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1629, '25 g', NULL, 0), (1107, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS PUMKIN', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1630, '5 g', NULL, 0), (1115, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS RIDGE GOURD', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1631, '5 g', NULL, 0), (1114, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS SNAKE GOURD LONG', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1632, '5 g', NULL, 0), (1117, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS SNAKE GOURD SHORT - CO 2', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1635, '5 g', NULL, 0), (1634, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS SNAKE GOURD WHITE SHORT', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1633, '5 g', NULL, 0), (1116, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS THANDU KEERAI (GREEN)', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1688, '25 g', NULL, 0), (1584, '100 g', NULL, 1), (1540, '1 kg', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('VS TOMATO', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (1638, '5 g', NULL, 0), (1119, '50 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('WAR', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (689, '250 g', NULL, 0), (688, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('WHIPSUPER', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (191, '250 ml', NULL, 0), (192, '500 ml', NULL, 1), (190, '1 L', NULL, 2)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('WINNER BUCKET', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (585, '8 kg', NULL, 0), (586, '10 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('YIELDWIN BUCKET', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (583, '8 kg', NULL, 0), (584, '10 kg', NULL, 1)) AS v(pid, v1, v2, ord);
WITH g AS (INSERT INTO field_variant_groups (title, option1_name, created_by) VALUES ('ZEB M-45', 'Pack size', 'auto: pack sizes') RETURNING id)
INSERT INTO field_variant_members (group_id, product_id, value1, value2, sort_order) SELECT g.id, v.pid, v.v1, v.v2, v.ord FROM g, (VALUES (91, '250 g', NULL, 0), (92, '500 g', NULL, 1)) AS v(pid, v1, v2, ord);

COMMIT;

-- ShiftQuota Seed Data — UB Campus Dining Services (Week of Mon 2026-12-14, America/New_York)
-- Replaces the manual UKG Pro + WhatsApp group loop with instant 1-way pickups and 2-way/3-way trade cycles.

TRUNCATE TABLE swap_audit_log, swap_proposals, swap_requests, shifts, class_blocks, workers RESTART IDENTITY CASCADE;

-- 16 UB student workers (9 F-1 international students strictly capped at 20.0h, 7 domestic students at 28.0h)
INSERT INTO workers (name, email, visa_status, weekly_hour_cap, min_rest_hours, qualifications) VALUES
  ('Rohan Kulkarni',  'rohankul@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['grill', 'prep']),
  ('Priya Nair',      'priyanai@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['grill', 'barista']),
  ('Lucas Rivera',    'lucasriv@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['barista', 'prep']),
  ('Aarav Patel',     'aaravpat@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['cashier', 'prep']),
  ('Maya Chen',       'mayachen@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['cashier', 'barista']),
  ('Ananya Sharma',   'ananyash@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['cashier', 'prep', 'dishroom']),
  ('Devika Iyer',     'devikaiy@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['barista', 'cashier']),
  ('Ethan Brooks',    'ethanbro@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['grill', 'dishroom', 'supervisor']),
  ('Sofia Morales',   'sofiamor@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['cashier', 'barista', 'supervisor']),
  ('Kabir Mehta',     'kabirmeh@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['grill', 'dishroom']),
  ('Zoe Kowalski',    'zoekowal@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['prep', 'dishroom', 'cashier']),
  ('Vikram Desai',    'vikramde@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['cashier', 'dishroom']),
  ('Hannah O''Connor','hannahoc@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['barista', 'prep']),
  ('Siddharth Rao',   'siddhart@buffalo.edu', 'F1',       20.00, 8.00, ARRAY['prep', 'grill']),
  ('Jordan Hayes',    'jordanh@buffalo.edu',  'DOMESTIC', 28.00, 8.00, ARRAY['cashier', 'grill', 'dishroom']),
  ('Nadia Benali',    'nadiaben@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['supervisor', 'cashier', 'barista']);

-- Class & Exam blocks (Week of 2026-12-14, EST -05:00)
INSERT INTO class_blocks (worker_id, day_of_week, starts_at, ends_at, kind, course_code) VALUES
  -- Worker 1 (Rohan): CSE 535 Final Exam conflicts with his Tue 14:00-18:00 grill shift
  (1, 1, '2026-12-15 14:00:00-05', '2026-12-15 16:30:00-05', 'EXAM',  'CSE 535'),
  (1, 3, '2026-12-17 09:00:00-05', '2026-12-17 10:30:00-05', 'CLASS', 'CSE 531'),
  -- Worker 2 (Priya): CSE 531 Final Exam conflicts with her Thu 12:00-16:00 barista shift
  (2, 3, '2026-12-17 13:00:00-05', '2026-12-17 15:30:00-05', 'EXAM',  'CSE 531'),
  (2, 2, '2026-12-16 09:00:00-05', '2026-12-16 11:00:00-05', 'CLASS', 'CSE 574'),
  -- Worker 3 (Lucas): CSE 574 Project Demo conflicts with his Wed 10:00-14:00 prep shift
  (3, 2, '2026-12-16 11:00:00-05', '2026-12-16 13:00:00-05', 'EXAM',  'CSE 574'),
  -- Worker 4 (Aarav): CSE 565 Exam conflicts with his Wed 15:00-19:00 cashier shift
  (4, 2, '2026-12-16 15:30:00-05', '2026-12-16 17:30:00-05', 'EXAM',  'CSE 565'),
  -- Worker 5 (Maya): CSE 535 Review Lab conflicts with her Fri 10:00-14:00 cashier shift
  (5, 4, '2026-12-18 11:00:00-05', '2026-12-18 13:00:00-05', 'EXAM',  'CSE 535'),
  -- Worker 6 (Ananya): Free on Fri evening (eligible 1-way pickup), busy Thu morning
  (6, 3, '2026-12-17 09:00:00-05', '2026-12-17 12:00:00-05', 'CLASS', 'EAS 503'),
  -- Worker 7 (Devika): Free Thu afternoon, busy Tue afternoon
  (7, 1, '2026-12-15 13:00:00-05', '2026-12-15 16:00:00-05', 'CLASS', 'CSE 574'),
  -- Worker 10 (Kabir): CSE 531 Exam Fri 15:00-17:30 (conflicts with his posted Fri 15:00-19:00 dishroom shift)
  (10, 4, '2026-12-18 15:00:00-05', '2026-12-18 17:30:00-05', 'EXAM', 'CSE 531'),
  -- Worker 12 (Vikram): Busy Wed afternoon
  (12, 2, '2026-12-16 14:00:00-05', '2026-12-16 17:00:00-05', 'CLASS', 'MTH 309'),
  -- Worker 14 (Siddharth): EAS 503 Exam Sat 10:00-12:00
  (14, 5, '2026-12-19 10:00:00-05', '2026-12-19 12:00:00-05', 'EXAM', 'EAS 503');

-- Shifts for billing week starting Monday 2026-12-14
INSERT INTO shifts (worker_id, dining_hall, station, starts_at, ends_at, week_start, status) VALUES
  -- === PURE 3-WAY CYCLE PARTICIPANTS ===
  -- Worker 1 (Rohan, F-1, total = 19.0h/20.0h): Mon 5h, Tue 4h (OPEN_FOR_SWAP), Thu 5h, Sat 5h
  (1, 'C3 Dining Center',   'grill',    '2026-12-14 15:00:00-05', '2026-12-14 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (1, 'C3 Dining Center',   'grill',    '2026-12-15 14:00:00-05', '2026-12-15 18:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 2
  (1, 'Goodyear Dining',    'prep',     '2026-12-17 15:00:00-05', '2026-12-17 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (1, 'C3 Dining Center',   'grill',    '2026-12-19 14:00:00-05', '2026-12-19 19:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 2 (Priya, F-1, total = 19.5h/20.0h): Mon 5.5h, Wed 5h, Thu 4h (OPEN_FOR_SWAP), Sat 5h
  (2, 'Putnam''s',          'barista',  '2026-12-14 08:00:00-05', '2026-12-14 13:30:00-05', '2026-12-14', 'ASSIGNED'),
  (2, 'C3 Dining Center',   'grill',    '2026-12-16 14:00:00-05', '2026-12-16 19:00:00-05', '2026-12-14', 'ASSIGNED'),
  (2, 'Putnam''s',          'barista',  '2026-12-17 12:00:00-05', '2026-12-17 16:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 7
  (2, 'Goodyear Dining',    'grill',    '2026-12-19 11:00:00-05', '2026-12-19 16:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 3 (Lucas, Domestic, total = 16.0h/28.0h): Mon 4h, Wed 4h (OPEN_FOR_SWAP), Fri 4h, Sun 4h
  (3, 'Crossroads Culinary','prep',     '2026-12-14 10:00:00-05', '2026-12-14 14:00:00-05', '2026-12-14', 'ASSIGNED'),
  (3, 'Goodyear Dining',    'prep',     '2026-12-16 10:00:00-05', '2026-12-16 14:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 10
  (3, 'Putnam''s',          'barista',  '2026-12-18 09:00:00-05', '2026-12-18 13:00:00-05', '2026-12-14', 'ASSIGNED'),
  (3, 'Crossroads Culinary','prep',     '2026-12-20 11:00:00-05', '2026-12-20 15:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- === 2-WAY CYCLE PARTICIPANTS ===
  -- Worker 4 (Aarav, F-1, total = 19.5h/20.0h): Mon 5.5h, Tue 5h, Wed 4h (OPEN_FOR_SWAP), Sat 5h
  (4, 'C3 Dining Center',   'cashier',  '2026-12-14 11:00:00-05', '2026-12-14 16:30:00-05', '2026-12-14', 'ASSIGNED'),
  (4, 'Goodyear Dining',    'prep',     '2026-12-15 10:00:00-05', '2026-12-15 15:00:00-05', '2026-12-14', 'ASSIGNED'),
  (4, 'C3 Dining Center',   'cashier',  '2026-12-16 15:00:00-05', '2026-12-16 19:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 15
  (4, 'C3 Dining Center',   'cashier',  '2026-12-19 15:00:00-05', '2026-12-19 20:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 5 (Maya, F-1, total = 19.0h/20.0h): Mon 5h, Tue 5h, Fri 4h (OPEN_FOR_SWAP), Sun 5h
  (5, 'Goodyear Dining',    'cashier',  '2026-12-14 14:00:00-05', '2026-12-14 19:00:00-05', '2026-12-14', 'ASSIGNED'),
  (5, 'Putnam''s',          'barista',  '2026-12-15 09:00:00-05', '2026-12-15 14:00:00-05', '2026-12-14', 'ASSIGNED'),
  (5, 'Goodyear Dining',    'cashier',  '2026-12-18 10:00:00-05', '2026-12-18 14:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 19
  (5, 'C3 Dining Center',   'cashier',  '2026-12-20 12:00:00-05', '2026-12-20 17:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- === 1-WAY PICKUP OPEN SHIFTS & ELIGIBLE / NEAR-CAP FRIENDS ===
  -- Worker 10 (Kabir, F-1, total = 18.0h/20.0h): posts Fri 15:00-19:00 dishroom (4h) due to CSE 531 exam
  (10, 'C3 Dining Center',  'grill',    '2026-12-14 16:00:00-05', '2026-12-14 21:00:00-05', '2026-12-14', 'ASSIGNED'),
  (10, 'Goodyear Dining',   'dishroom', '2026-12-16 16:00:00-05', '2026-12-16 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (10, 'Goodyear Dining',   'dishroom', '2026-12-18 15:00:00-05', '2026-12-18 19:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 23
  (10, 'C3 Dining Center',  'grill',    '2026-12-20 15:00:00-05', '2026-12-20 20:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 14 (Siddharth, F-1, total = 16.0h/20.0h): posts Sat 09:00-13:00 prep (4h) due to EAS 503 exam
  (14, 'Crossroads Culinary','prep',    '2026-12-15 11:00:00-05', '2026-12-15 15:00:00-05', '2026-12-14', 'ASSIGNED'),
  (14, 'C3 Dining Center',  'grill',    '2026-12-17 16:00:00-05', '2026-12-17 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (14, 'Goodyear Dining',   'prep',     '2026-12-19 09:00:00-05', '2026-12-19 13:00:00-05', '2026-12-14', 'OPEN_FOR_SWAP'), -- shift_id 27
  (14, 'Crossroads Culinary','prep',    '2026-12-20 14:00:00-05', '2026-12-20 18:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 6 (Ananya, F-1, total = 14.0h/20.0h): 6h headroom -> eligible for 1-way pickup of Kabir's Fri dishroom OR Siddharth's Sat prep!
  (6,  'C3 Dining Center',  'cashier',  '2026-12-14 10:00:00-05', '2026-12-14 15:00:00-05', '2026-12-14', 'ASSIGNED'),
  (6,  'Goodyear Dining',   'prep',     '2026-12-16 12:00:00-05', '2026-12-16 17:00:00-05', '2026-12-14', 'ASSIGNED'),
  (6,  'C3 Dining Center',  'cashier',  '2026-12-20 10:00:00-05', '2026-12-20 14:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 7 (Devika, F-1, total = 15.0h/20.0h): 5h headroom -> eligible for 1-way pickup of Maya's Fri cashier or Priya's Thu barista!
  (7,  'Putnam''s',         'barista',  '2026-12-14 13:00:00-05', '2026-12-14 18:00:00-05', '2026-12-14', 'ASSIGNED'),
  (7,  'C3 Dining Center',  'cashier',  '2026-12-16 10:00:00-05', '2026-12-16 15:00:00-05', '2026-12-14', 'ASSIGNED'),
  (7,  'Putnam''s',         'barista',  '2026-12-19 13:00:00-05', '2026-12-19 18:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 8 (Ethan, Domestic, total = 18.0h/28.0h): 10h headroom -> eligible for grill/dishroom
  (8,  'C3 Dining Center',  'supervisor','2026-12-14 14:00:00-05','2026-12-14 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (8,  'Goodyear Dining',   'grill',    '2026-12-16 14:00:00-05', '2026-12-16 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (8,  'C3 Dining Center',  'supervisor','2026-12-19 14:00:00-05','2026-12-19 20:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 9 (Sofia, Domestic, total = 16.0h/28.0h): 12h headroom
  (9,  'Putnam''s',         'barista',  '2026-12-15 08:00:00-05', '2026-12-15 14:00:00-05', '2026-12-14', 'ASSIGNED'),
  (9,  'C3 Dining Center',  'supervisor','2026-12-17 14:00:00-05','2026-12-17 19:00:00-05', '2026-12-14', 'ASSIGNED'),
  (9,  'Goodyear Dining',   'cashier',  '2026-12-20 11:00:00-05', '2026-12-20 16:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 11 (Zoe, Domestic, total = 12.0h/28.0h): 16h headroom
  (11, 'Crossroads Culinary','prep',    '2026-12-14 11:00:00-05', '2026-12-14 17:00:00-05', '2026-12-14', 'ASSIGNED'),
  (11, 'Goodyear Dining',   'dishroom', '2026-12-17 11:00:00-05', '2026-12-17 17:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 12 (Vikram, F-1, total = 18.0h/20.0h): ONLY 2.0h headroom -> BLOCKED from picking up any 4.0h shift! (Demonstrates F-1 guard)
  (12, 'C3 Dining Center',  'cashier',  '2026-12-14 15:00:00-05', '2026-12-14 21:00:00-05', '2026-12-14', 'ASSIGNED'),
  (12, 'Goodyear Dining',   'dishroom', '2026-12-15 15:00:00-05', '2026-12-15 21:00:00-05', '2026-12-14', 'ASSIGNED'),
  (12, 'C3 Dining Center',  'cashier',  '2026-12-17 15:00:00-05', '2026-12-17 21:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 13 (Hannah, Domestic, total = 14.0h/28.0h)
  (13, 'Putnam''s',         'barista',  '2026-12-15 14:00:00-05', '2026-12-15 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (13, 'Crossroads Culinary','prep',    '2026-12-18 11:00:00-05', '2026-12-18 19:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 15 (Jordan, Domestic, total = 15.0h/28.0h)
  (15, 'C3 Dining Center',  'grill',    '2026-12-15 16:00:00-05', '2026-12-15 21:00:00-05', '2026-12-14', 'ASSIGNED'),
  (15, 'Goodyear Dining',   'cashier',  '2026-12-17 10:00:00-05', '2026-12-17 15:00:00-05', '2026-12-14', 'ASSIGNED'),
  (15, 'C3 Dining Center',  'dishroom', '2026-12-19 16:00:00-05', '2026-12-19 21:00:00-05', '2026-12-14', 'ASSIGNED'),

  -- Worker 16 (Nadia, Domestic, total = 16.0h/28.0h)
  (16, 'C3 Dining Center',  'supervisor','2026-12-15 14:00:00-05','2026-12-15 20:00:00-05', '2026-12-14', 'ASSIGNED'),
  (16, 'Goodyear Dining',   'supervisor','2026-12-18 14:00:00-05','2026-12-18 19:00:00-05', '2026-12-14', 'ASSIGNED'),
  (16, 'Putnam''s',         'barista',  '2026-12-20 09:00:00-05', '2026-12-20 14:00:00-05', '2026-12-14', 'ASSIGNED');

-- Open Swap Requests (posted from UKG Pro schedule to ShiftQuota swap board)
INSERT INTO swap_requests (shift_id, requester_id, preferred_stations, note, status) VALUES
  (2,  1,  ARRAY['prep', 'grill'],     'CSE 535 Final Exam Tue 2-4:30 PM — need swap to keep 19h F-1 hours', 'OPEN'),
  (7,  2,  ARRAY['grill', 'barista'],  'CSE 531 Final Exam Thu 1-3:30 PM — F-1 at 19.5h/20h, need 4h trade', 'OPEN'),
  (10, 3,  ARRAY['barista', 'prep'],   'CSE 574 project demo Wed 11-1 PM — happy to take barista Thu',       'OPEN'),
  (15, 4,  ARRAY['cashier', 'prep'],   'CSE 565 Exam Wed 3:30-5:30 PM — F-1 at 19.5h/20h, need even swap',   'OPEN'),
  (19, 5,  ARRAY['cashier', 'barista'],'CSE 535 lab review Fri 11-1 PM — can cover Wed afternoon cashier',   'OPEN'),
  (23, 10, ARRAY['dishroom', 'grill'], 'CSE 531 Exam Fri 3-5:30 PM — anyone free to pick up Goodyear dish?', 'OPEN'),
  (27, 14, ARRAY['prep'],              'EAS 503 Exam Sat morning — looking for 1-way pickup or trade',       'OPEN');

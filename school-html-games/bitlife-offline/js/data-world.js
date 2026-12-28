/* ==========================================================================
   BitLife Offline — js/data-world.js
   Careers, houses, cars, crimes, pets, activity metadata.
   Plain browser JS. No modules, no fetch. Loads over file://.
   ========================================================================== */
window.BitSim = window.BitSim || {};
window.BitSim.data = window.BitSim.data || {};

(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     CAREERS
     req.degree: null | 'highschool' | 'university' | 'grad' | 'med' | 'law'
     levels ascend in salary. yearsReq = total years you need in-level before
     a promotion roll, perfReq = performance score (0-100) to be eligible.
     --------------------------------------------------------------------- */
  var careers = [
    /* ---------- ENTRY ---------- */
    {
      id: 'cashier', track: 'entry', title: 'Cashier', emoji: '🧾', raises: 0.03,
      req: { smarts: 0, looks: 0, degree: null },
      levels: [
        { title: 'Cashier', salary: 24000, yearsReq: 0, perfReq: 0 },
        { title: 'Head Cashier', salary: 28000, yearsReq: 2, perfReq: 55 },
        { title: 'Shift Supervisor', salary: 34000, yearsReq: 3, perfReq: 65 },
        { title: 'Assistant Store Manager', salary: 44000, yearsReq: 4, perfReq: 72 },
        { title: 'Store Manager', salary: 58000, yearsReq: 5, perfReq: 80 }
      ]
    },
    {
      id: 'pizza_delivery', track: 'entry', title: 'Pizza Delivery Driver', emoji: '🍕', raises: 0.02,
      req: { smarts: 0, looks: 0, degree: null },
      levels: [
        { title: 'Pizza Delivery Driver', salary: 26000, yearsReq: 0, perfReq: 0 },
        { title: 'Senior Delivery Driver', salary: 30000, yearsReq: 2, perfReq: 50 },
        { title: 'Delivery Lead', salary: 36000, yearsReq: 3, perfReq: 62 },
        { title: 'Store Manager', salary: 52000, yearsReq: 5, perfReq: 75 }
      ]
    },
    {
      id: 'construction', track: 'entry', title: 'Construction Worker', emoji: '👷', raises: 0.04,
      req: { smarts: 10, looks: 0, degree: null },
      levels: [
        { title: 'Construction Worker', salary: 38000, yearsReq: 0, perfReq: 0 },
        { title: 'Carpenter', salary: 50000, yearsReq: 3, perfReq: 60 },
        { title: 'Site Foreman', salary: 68000, yearsReq: 4, perfReq: 70 },
        { title: 'Site Manager', salary: 92000, yearsReq: 5, perfReq: 78 },
        { title: 'Construction Director', salary: 135000, yearsReq: 6, perfReq: 85 }
      ]
    },
    {
      id: 'trucker', track: 'entry', title: 'Trucker', emoji: '🚚', raises: 0.03,
      req: { smarts: 5, looks: 0, degree: null },
      levels: [
        { title: 'Trucker', salary: 44000, yearsReq: 0, perfReq: 0 },
        { title: 'Long-Haul Driver', salary: 56000, yearsReq: 3, perfReq: 55 },
        { title: 'Fleet Driver', salary: 68000, yearsReq: 4, perfReq: 66 },
        { title: 'Logistics Coordinator', salary: 86000, yearsReq: 4, perfReq: 76 }
      ]
    },
    {
      id: 'firefighter', track: 'entry', title: 'Firefighter', emoji: '🚒', raises: 0.035,
      req: { smarts: 25, looks: 20, degree: 'highschool' },
      levels: [
        { title: 'Firefighter Recruit', salary: 42000, yearsReq: 0, perfReq: 0 },
        { title: 'Firefighter', salary: 54000, yearsReq: 3, perfReq: 60 },
        { title: 'Fire Engineer', salary: 68000, yearsReq: 4, perfReq: 70 },
        { title: 'Fire Captain', salary: 92000, yearsReq: 6, perfReq: 80 },
        { title: 'Battalion Chief', salary: 128000, yearsReq: 7, perfReq: 86 }
      ]
    },
    {
      id: 'police_officer', track: 'entry', title: 'Police Officer', emoji: '🚔', raises: 0.035,
      req: { smarts: 30, looks: 25, degree: 'highschool' },
      levels: [
        { title: 'Police Cadet', salary: 40000, yearsReq: 0, perfReq: 0 },
        { title: 'Police Officer', salary: 56000, yearsReq: 3, perfReq: 62 },
        { title: 'Detective', salary: 76000, yearsReq: 5, perfReq: 72 },
        { title: 'Sergeant', salary: 94000, yearsReq: 5, perfReq: 80 },
        { title: 'Police Chief', salary: 150000, yearsReq: 8, perfReq: 88 }
      ]
    },
    {
      id: 'teacher', track: 'entry', title: 'Teacher', emoji: '🍎', raises: 0.03,
      req: { smarts: 55, looks: 10, degree: 'university' },
      levels: [
        { title: 'Teaching Assistant', salary: 34000, yearsReq: 0, perfReq: 0 },
        { title: 'Teacher', salary: 48000, yearsReq: 2, perfReq: 55 },
        { title: 'Senior Teacher', salary: 62000, yearsReq: 5, perfReq: 68 },
        { title: 'Department Head', salary: 78000, yearsReq: 5, perfReq: 78 },
        { title: 'Principal', salary: 112000, yearsReq: 6, perfReq: 85 }
      ]
    },
    {
      id: 'soldier', track: 'entry', title: 'Soldier', emoji: '🪖', raises: 0.03,
      req: { smarts: 20, looks: 15, degree: null },
      levels: [
        { title: 'Private', salary: 32000, yearsReq: 0, perfReq: 0 },
        { title: 'Corporal', salary: 44000, yearsReq: 3, perfReq: 60 },
        { title: 'Sergeant', salary: 60000, yearsReq: 4, perfReq: 70 },
        { title: 'Lieutenant', salary: 82000, yearsReq: 5, perfReq: 78 },
        { title: 'Colonel', salary: 132000, yearsReq: 7, perfReq: 88 }
      ]
    },
    {
      id: 'farmer', track: 'entry', title: 'Farmer', emoji: '🌾', raises: 0.025,
      req: { smarts: 5, looks: 0, degree: null },
      levels: [
        { title: 'Farmhand', salary: 28000, yearsReq: 0, perfReq: 0 },
        { title: 'Farmer', salary: 38000, yearsReq: 3, perfReq: 55 },
        { title: 'Farm Owner', salary: 62000, yearsReq: 5, perfReq: 70 },
        { title: 'Agribusiness Owner', salary: 140000, yearsReq: 6, perfReq: 82 }
      ]
    },
    {
      id: 'mechanic', track: 'entry', title: 'Mechanic', emoji: '🔧', raises: 0.035,
      req: { smarts: 20, looks: 0, degree: null },
      levels: [
        { title: 'Lube Tech', salary: 30000, yearsReq: 0, perfReq: 0 },
        { title: 'Mechanic', salary: 44000, yearsReq: 2, perfReq: 58 },
        { title: 'Master Mechanic', salary: 62000, yearsReq: 4, perfReq: 70 },
        { title: 'Shop Owner', salary: 96000, yearsReq: 5, perfReq: 80 }
      ]
    },
    {
      id: 'realtor', track: 'entry', title: 'Realtor', emoji: '🔑', raises: 0.045,
      req: { smarts: 30, looks: 45, degree: null },
      levels: [
        { title: 'Real Estate Assistant', salary: 34000, yearsReq: 0, perfReq: 0 },
        { title: 'Realtor', salary: 52000, yearsReq: 2, perfReq: 55 },
        { title: 'Top Producer', salary: 88000, yearsReq: 3, perfReq: 70 },
        { title: 'Broker', salary: 145000, yearsReq: 5, perfReq: 80 },
        { title: 'Luxury Broker', salary: 260000, yearsReq: 5, perfReq: 88 }
      ]
    },

    /* ---------- CORPORATE ---------- */
    {
      id: 'barista', track: 'corporate', title: 'Barista', emoji: '☕', raises: 0.03,
      req: { smarts: 0, looks: 10, degree: null },
      levels: [
        { title: 'Barista', salary: 27000, yearsReq: 0, perfReq: 0 },
        { title: 'Head Barista', salary: 33000, yearsReq: 2, perfReq: 55 },
        { title: 'Shift Lead', salary: 39000, yearsReq: 3, perfReq: 65 },
        { title: 'Cafe Manager', salary: 55000, yearsReq: 4, perfReq: 75 }
      ]
    },
    {
      id: 'retail', track: 'corporate', title: 'Retail Associate', emoji: '🛍️', raises: 0.03,
      req: { smarts: 0, looks: 20, degree: null },
      levels: [
        { title: 'Retail Associate', salary: 26000, yearsReq: 0, perfReq: 0 },
        { title: 'Senior Associate', salary: 32000, yearsReq: 2, perfReq: 55 },
        { title: 'Floor Supervisor', salary: 41000, yearsReq: 3, perfReq: 66 },
        { title: 'Store Manager', salary: 60000, yearsReq: 4, perfReq: 76 },
        { title: 'Regional Manager', salary: 95000, yearsReq: 5, perfReq: 84 }
      ]
    },
    {
      id: 'admin_assistant', track: 'corporate', title: 'Admin Assistant', emoji: '📎', raises: 0.03,
      req: { smarts: 25, looks: 20, degree: null },
      levels: [
        { title: 'Receptionist', salary: 30000, yearsReq: 0, perfReq: 0 },
        { title: 'Admin Assistant', salary: 38000, yearsReq: 2, perfReq: 55 },
        { title: 'Executive Assistant', salary: 52000, yearsReq: 3, perfReq: 68 },
        { title: 'Office Manager', salary: 70000, yearsReq: 4, perfReq: 78 }
      ]
    },
    {
      id: 'sales_rep', track: 'corporate', title: 'Sales Representative', emoji: '📞', raises: 0.04,
      req: { smarts: 30, looks: 45, degree: 'highschool' },
      levels: [
        { title: 'Sales Representative', salary: 38000, yearsReq: 0, perfReq: 0 },
        { title: 'Account Executive', salary: 56000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior AE', salary: 82000, yearsReq: 3, perfReq: 70 },
        { title: 'Sales Manager', salary: 120000, yearsReq: 4, perfReq: 78 },
        { title: 'VP of Sales', salary: 210000, yearsReq: 5, perfReq: 86 }
      ]
    },
    {
      id: 'accountant', track: 'corporate', title: 'Accountant', emoji: '🧮', raises: 0.035,
      req: { smarts: 55, looks: 10, degree: 'university' },
      levels: [
        { title: 'Junior Accountant', salary: 42000, yearsReq: 0, perfReq: 0 },
        { title: 'Accountant', salary: 58000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior Accountant', salary: 78000, yearsReq: 4, perfReq: 70 },
        { title: 'Controller', salary: 112000, yearsReq: 5, perfReq: 80 },
        { title: 'Chief Financial Officer', salary: 240000, yearsReq: 6, perfReq: 88 }
      ]
    },
    {
      id: 'marketing_associate', track: 'corporate', title: 'Marketing Associate', emoji: '📈', raises: 0.04,
      req: { smarts: 45, looks: 55, degree: 'university' },
      levels: [
        { title: 'Marketing Intern', salary: 32000, yearsReq: 0, perfReq: 0 },
        { title: 'Marketing Associate', salary: 48000, yearsReq: 2, perfReq: 55 },
        { title: 'Marketing Manager', salary: 76000, yearsReq: 3, perfReq: 68 },
        { title: 'Brand Director', salary: 128000, yearsReq: 4, perfReq: 78 },
        { title: 'Chief Marketing Officer', salary: 220000, yearsReq: 5, perfReq: 86 }
      ]
    },
    {
      id: 'hr_coordinator', track: 'corporate', title: 'HR Coordinator', emoji: '🤝', raises: 0.03,
      req: { smarts: 40, looks: 40, degree: 'university' },
      levels: [
        { title: 'HR Assistant', salary: 34000, yearsReq: 0, perfReq: 0 },
        { title: 'HR Coordinator', salary: 46000, yearsReq: 2, perfReq: 55 },
        { title: 'HR Manager', salary: 68000, yearsReq: 4, perfReq: 68 },
        { title: 'HR Director', salary: 105000, yearsReq: 5, perfReq: 78 },
        { title: 'Chief People Officer', salary: 185000, yearsReq: 6, perfReq: 86 }
      ]
    },
    {
      id: 'project_manager', track: 'corporate', title: 'Project Manager', emoji: '📊', raises: 0.04,
      req: { smarts: 55, looks: 35, degree: 'university' },
      levels: [
        { title: 'Project Coordinator', salary: 46000, yearsReq: 0, perfReq: 0 },
        { title: 'Project Manager', salary: 68000, yearsReq: 3, perfReq: 58 },
        { title: 'Senior PM', salary: 94000, yearsReq: 4, perfReq: 70 },
        { title: 'Program Director', salary: 142000, yearsReq: 5, perfReq: 80 },
        { title: 'Chief Operating Officer', salary: 265000, yearsReq: 6, perfReq: 88 }
      ]
    },
    {
      id: 'consultant', track: 'corporate', title: 'Consultant', emoji: '💼', raises: 0.05,
      req: { smarts: 70, looks: 50, degree: 'university' },
      levels: [
        { title: 'Business Analyst', salary: 58000, yearsReq: 0, perfReq: 0 },
        { title: 'Consultant', salary: 86000, yearsReq: 2, perfReq: 60 },
        { title: 'Senior Consultant', salary: 124000, yearsReq: 3, perfReq: 72 },
        { title: 'Engagement Manager', salary: 180000, yearsReq: 4, perfReq: 80 },
        { title: 'Partner', salary: 340000, yearsReq: 6, perfReq: 88 }
      ]
    },
    {
      id: 'investment_banker', track: 'corporate', title: 'Investment Banker', emoji: '🏦', raises: 0.06,
      req: { smarts: 82, looks: 55, degree: 'university' },
      levels: [
        { title: 'Investment Banking Analyst', salary: 95000, yearsReq: 0, perfReq: 0 },
        { title: 'Associate', salary: 155000, yearsReq: 3, perfReq: 62 },
        { title: 'Vice President', salary: 260000, yearsReq: 4, perfReq: 74 },
        { title: 'Managing Director', salary: 520000, yearsReq: 5, perfReq: 84 },
        { title: 'Head of Investment Banking', salary: 900000, yearsReq: 6, perfReq: 90 }
      ]
    },
    {
      id: 'hedge_fund', track: 'corporate', title: 'Hedge Fund Manager', emoji: '💸', raises: 0.07,
      req: { smarts: 88, looks: 40, degree: 'grad' },
      levels: [
        { title: 'Quant Analyst', salary: 140000, yearsReq: 0, perfReq: 0 },
        { title: 'Portfolio Manager', salary: 300000, yearsReq: 3, perfReq: 64 },
        { title: 'Senior PM', salary: 620000, yearsReq: 4, perfReq: 76 },
        { title: 'Fund Partner', salary: 1100000, yearsReq: 5, perfReq: 86 },
        { title: 'Fund Founder', salary: 2000000, yearsReq: 6, perfReq: 92 }
      ]
    },
    {
      id: 'ceo', track: 'corporate', title: 'Chief Executive Officer', emoji: '👑', raises: 0.08,
      req: { smarts: 85, looks: 60, degree: 'grad' },
      levels: [
        { title: 'Executive VP', salary: 280000, yearsReq: 0, perfReq: 0 },
        { title: 'Chief Operating Officer', salary: 480000, yearsReq: 5, perfReq: 68 },
        { title: 'Chief Executive Officer', salary: 900000, yearsReq: 5, perfReq: 80 },
        { title: 'Chairman & CEO', salary: 1600000, yearsReq: 6, perfReq: 90 }
      ]
    },

    /* ---------- TECH ---------- */
    {
      id: 'qa_tester', track: 'tech', title: 'QA Tester', emoji: '🐛', raises: 0.04,
      req: { smarts: 45, looks: 10, degree: 'highschool' },
      levels: [
        { title: 'QA Tester', salary: 40000, yearsReq: 0, perfReq: 0 },
        { title: 'QA Engineer', salary: 58000, yearsReq: 2, perfReq: 58 },
        { title: 'Automation Engineer', salary: 78000, yearsReq: 3, perfReq: 70 },
        { title: 'QA Lead', salary: 104000, yearsReq: 4, perfReq: 80 }
      ]
    },
    {
      id: 'junior_dev', track: 'tech', title: 'Junior Developer', emoji: '💻', raises: 0.055,
      req: { smarts: 60, looks: 0, degree: 'university' },
      levels: [
        { title: 'Junior Developer', salary: 62000, yearsReq: 0, perfReq: 0 },
        { title: 'Developer', salary: 86000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior Developer', salary: 128000, yearsReq: 3, perfReq: 72 },
        { title: 'Staff Engineer', salary: 178000, yearsReq: 4, perfReq: 82 }
      ]
    },
    {
      id: 'developer', track: 'tech', title: 'Software Developer', emoji: '⌨️', raises: 0.05,
      req: { smarts: 65, looks: 0, degree: 'university' },
      levels: [
        { title: 'Software Developer', salary: 82000, yearsReq: 0, perfReq: 0 },
        { title: 'Senior Developer', salary: 118000, yearsReq: 3, perfReq: 62 },
        { title: 'Lead Developer', salary: 155000, yearsReq: 3, perfReq: 74 },
        { title: 'Principal Engineer', salary: 205000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'senior_dev', track: 'tech', title: 'Senior Engineer', emoji: '🧑‍💻', raises: 0.05,
      req: { smarts: 78, looks: 0, degree: 'university' },
      levels: [
        { title: 'Senior Engineer', salary: 135000, yearsReq: 0, perfReq: 0 },
        { title: 'Staff Engineer', salary: 180000, yearsReq: 3, perfReq: 66 },
        { title: 'Principal Engineer', salary: 235000, yearsReq: 4, perfReq: 78 },
        { title: 'Distinguished Engineer', salary: 320000, yearsReq: 5, perfReq: 88 }
      ]
    },
    {
      id: 'sre', track: 'tech', title: 'Site Reliability Engineer', emoji: '🛠️', raises: 0.05,
      req: { smarts: 75, looks: 0, degree: 'university' },
      levels: [
        { title: 'SRE I', salary: 105000, yearsReq: 0, perfReq: 0 },
        { title: 'SRE II', salary: 140000, yearsReq: 3, perfReq: 66 },
        { title: 'Senior SRE', salary: 180000, yearsReq: 3, perfReq: 76 },
        { title: 'SRE Manager', salary: 240000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'data_scientist', track: 'tech', title: 'Data Scientist', emoji: '📉', raises: 0.055,
      req: { smarts: 80, looks: 0, degree: 'grad' },
      levels: [
        { title: 'Data Analyst', salary: 78000, yearsReq: 0, perfReq: 0 },
        { title: 'Data Scientist', salary: 118000, yearsReq: 2, perfReq: 62 },
        { title: 'Senior Data Scientist', salary: 162000, yearsReq: 3, perfReq: 74 },
        { title: 'Head of Data', salary: 230000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'game_dev', track: 'tech', title: 'Game Developer', emoji: '🎮', raises: 0.045,
      req: { smarts: 60, looks: 10, degree: 'university' },
      levels: [
        { title: 'Junior Game Dev', salary: 55000, yearsReq: 0, perfReq: 0 },
        { title: 'Game Developer', salary: 78000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior Game Dev', salary: 108000, yearsReq: 3, perfReq: 70 },
        { title: 'Technical Director', salary: 158000, yearsReq: 4, perfReq: 80 },
        { title: 'Studio Head', salary: 260000, yearsReq: 5, perfReq: 88 }
      ]
    },
    {
      id: 'engineering_manager', track: 'tech', title: 'Engineering Manager', emoji: '🗂️', raises: 0.05,
      req: { smarts: 78, looks: 30, degree: 'university' },
      levels: [
        { title: 'Tech Lead', salary: 150000, yearsReq: 0, perfReq: 0 },
        { title: 'Engineering Manager', salary: 195000, yearsReq: 3, perfReq: 66 },
        { title: 'Director of Engineering', salary: 275000, yearsReq: 4, perfReq: 78 },
        { title: 'VP of Engineering', salary: 380000, yearsReq: 5, perfReq: 86 }
      ]
    },
    {
      id: 'cto', track: 'tech', title: 'CTO', emoji: '🚀', raises: 0.06,
      req: { smarts: 88, looks: 40, degree: 'university' },
      levels: [
        { title: 'Principal Architect', salary: 240000, yearsReq: 0, perfReq: 0 },
        { title: 'VP of Engineering', salary: 340000, yearsReq: 4, perfReq: 70 },
        { title: 'Chief Technology Officer', salary: 560000, yearsReq: 4, perfReq: 82 },
        { title: 'CTO & Board Member', salary: 820000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'startup_founder', track: 'tech', title: 'Startup Founder', emoji: '🦄', raises: 0.09,
      req: { smarts: 70, looks: 50, degree: null },
      levels: [
        { title: 'Garage Founder', salary: 18000, yearsReq: 0, perfReq: 0 },
        { title: 'Seed-Stage Founder', salary: 62000, yearsReq: 2, perfReq: 56 },
        { title: 'Series A Founder', salary: 130000, yearsReq: 3, perfReq: 70 },
        { title: 'Unicorn Founder', salary: 420000, yearsReq: 4, perfReq: 82 },
        { title: 'Serial Founder', salary: 1100000, yearsReq: 5, perfReq: 90 }
      ]
    },

    /* ---------- MEDICAL ---------- */
    {
      id: 'nurse', track: 'medical', title: 'Nurse', emoji: '🩺', raises: 0.035,
      req: { smarts: 60, looks: 20, degree: 'university' },
      levels: [
        { title: 'Student Nurse', salary: 44000, yearsReq: 0, perfReq: 0 },
        { title: 'Registered Nurse', salary: 72000, yearsReq: 2, perfReq: 58 },
        { title: 'Charge Nurse', salary: 94000, yearsReq: 3, perfReq: 70 },
        { title: 'Nurse Practitioner', salary: 132000, yearsReq: 4, perfReq: 80 }
      ]
    },
    {
      id: 'paramedic', track: 'medical', title: 'Paramedic', emoji: '🚑', raises: 0.035,
      req: { smarts: 50, looks: 20, degree: 'highschool' },
      levels: [
        { title: 'EMT', salary: 38000, yearsReq: 0, perfReq: 0 },
        { title: 'Paramedic', salary: 56000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior Paramedic', salary: 72000, yearsReq: 3, perfReq: 70 },
        { title: 'EMS Supervisor', salary: 96000, yearsReq: 4, perfReq: 80 }
      ]
    },
    {
      id: 'pharmacist', track: 'medical', title: 'Pharmacist', emoji: '💊', raises: 0.035,
      req: { smarts: 72, looks: 20, degree: 'grad' },
      levels: [
        { title: 'Pharmacy Intern', salary: 62000, yearsReq: 0, perfReq: 0 },
        { title: 'Pharmacist', salary: 122000, yearsReq: 2, perfReq: 62 },
        { title: 'Clinical Pharmacist', salary: 142000, yearsReq: 3, perfReq: 74 },
        { title: 'Pharmacy Director', salary: 185000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'dentist', track: 'medical', title: 'Dentist', emoji: '🦷', raises: 0.04,
      req: { smarts: 76, looks: 30, degree: 'med' },
      levels: [
        { title: 'Dental Associate', salary: 130000, yearsReq: 0, perfReq: 0 },
        { title: 'Dentist', salary: 175000, yearsReq: 3, perfReq: 64 },
        { title: 'Senior Dentist', salary: 220000, yearsReq: 3, perfReq: 76 },
        { title: 'Practice Owner', salary: 320000, yearsReq: 4, perfReq: 86 }
      ]
    },
    {
      id: 'physician', track: 'medical', title: 'Physician', emoji: '🧑‍⚕️', raises: 0.04,
      req: { smarts: 85, looks: 25, degree: 'med' },
      levels: [
        { title: 'Resident Physician', salary: 72000, yearsReq: 0, perfReq: 0 },
        { title: 'Physician', salary: 210000, yearsReq: 3, perfReq: 66 },
        { title: 'Attending Physician', salary: 265000, yearsReq: 3, perfReq: 78 },
        { title: 'Chief of Medicine', salary: 380000, yearsReq: 4, perfReq: 86 }
      ]
    },
    {
      id: 'surgeon', track: 'medical', title: 'Surgeon', emoji: '🔪', raises: 0.045,
      req: { smarts: 90, looks: 20, degree: 'med' },
      levels: [
        { title: 'Surgical Resident', salary: 88000, yearsReq: 0, perfReq: 0 },
        { title: 'General Surgeon', salary: 290000, yearsReq: 4, perfReq: 68 },
        { title: 'Senior Surgeon', salary: 380000, yearsReq: 3, perfReq: 80 },
        { title: 'Chief of Surgery', salary: 540000, yearsReq: 4, perfReq: 88 }
      ]
    },
    {
      id: 'anesthesiologist', track: 'medical', title: 'Anesthesiologist', emoji: '😴', raises: 0.04,
      req: { smarts: 88, looks: 15, degree: 'med' },
      levels: [
        { title: 'Anesthesia Resident', salary: 84000, yearsReq: 0, perfReq: 0 },
        { title: 'Anesthesiologist', salary: 300000, yearsReq: 3, perfReq: 68 },
        { title: 'Senior Anesthesiologist', salary: 360000, yearsReq: 3, perfReq: 80 },
        { title: 'Chief Anesthesiologist', salary: 430000, yearsReq: 4, perfReq: 88 }
      ]
    },
    {
      id: 'psychiatrist', track: 'medical', title: 'Psychiatrist', emoji: '🛋️', raises: 0.04,
      req: { smarts: 84, looks: 25, degree: 'med' },
      levels: [
        { title: 'Psychiatry Resident', salary: 70000, yearsReq: 0, perfReq: 0 },
        { title: 'Psychiatrist', salary: 195000, yearsReq: 3, perfReq: 66 },
        { title: 'Senior Psychiatrist', salary: 240000, yearsReq: 3, perfReq: 78 },
        { title: 'Clinic Director', salary: 310000, yearsReq: 4, perfReq: 86 }
      ]
    },
    {
      id: 'veterinarian', track: 'medical', title: 'Veterinarian', emoji: '🐕', raises: 0.035,
      req: { smarts: 74, looks: 25, degree: 'med' },
      levels: [
        { title: 'Vet Associate', salary: 82000, yearsReq: 0, perfReq: 0 },
        { title: 'Veterinarian', salary: 112000, yearsReq: 2, perfReq: 64 },
        { title: 'Senior Veterinarian', salary: 145000, yearsReq: 3, perfReq: 76 },
        { title: 'Clinic Owner', salary: 210000, yearsReq: 4, perfReq: 86 }
      ]
    },

    /* ---------- LEGAL ---------- */
    {
      id: 'paralegal', track: 'legal', title: 'Paralegal', emoji: '📝', raises: 0.03,
      req: { smarts: 55, looks: 20, degree: 'university' },
      levels: [
        { title: 'Legal Assistant', salary: 38000, yearsReq: 0, perfReq: 0 },
        { title: 'Paralegal', salary: 54000, yearsReq: 2, perfReq: 58 },
        { title: 'Senior Paralegal', salary: 68000, yearsReq: 3, perfReq: 70 },
        { title: 'Paralegal Supervisor', salary: 84000, yearsReq: 4, perfReq: 80 }
      ]
    },
    {
      id: 'law_clerk', track: 'legal', title: 'Law Clerk', emoji: '⚖️', raises: 0.04,
      req: { smarts: 72, looks: 25, degree: 'law' },
      levels: [
        { title: 'Law Clerk', salary: 62000, yearsReq: 0, perfReq: 0 },
        { title: 'Judicial Clerk', salary: 84000, yearsReq: 2, perfReq: 62 },
        { title: 'Senior Clerk', salary: 98000, yearsReq: 3, perfReq: 74 },
        { title: 'Court Administrator', salary: 132000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'associate_attorney', track: 'legal', title: 'Associate Attorney', emoji: '👔', raises: 0.05,
      req: { smarts: 80, looks: 35, degree: 'law' },
      levels: [
        { title: 'Junior Associate', salary: 96000, yearsReq: 0, perfReq: 0 },
        { title: 'Associate Attorney', salary: 150000, yearsReq: 3, perfReq: 62 },
        { title: 'Senior Associate', salary: 205000, yearsReq: 3, perfReq: 74 },
        { title: 'Partner', salary: 340000, yearsReq: 5, perfReq: 85 }
      ]
    },
    {
      id: 'trial_attorney', track: 'legal', title: 'Trial Attorney', emoji: '🎙️', raises: 0.055,
      req: { smarts: 82, looks: 55, degree: 'law' },
      levels: [
        { title: 'Trial Associate', salary: 110000, yearsReq: 0, perfReq: 0 },
        { title: 'Trial Attorney', salary: 168000, yearsReq: 3, perfReq: 64 },
        { title: 'Lead Trial Attorney', salary: 245000, yearsReq: 3, perfReq: 76 },
        { title: 'Trial Partner', salary: 420000, yearsReq: 5, perfReq: 86 }
      ]
    },
    {
      id: 'public_defender', track: 'legal', title: 'Public Defender', emoji: '🛡️', raises: 0.03,
      req: { smarts: 74, looks: 30, degree: 'law' },
      levels: [
        { title: 'Public Defender I', salary: 62000, yearsReq: 0, perfReq: 0 },
        { title: 'Public Defender II', salary: 78000, yearsReq: 3, perfReq: 62 },
        { title: 'Senior Public Defender', salary: 96000, yearsReq: 3, perfReq: 74 },
        { title: 'Chief Public Defender', salary: 128000, yearsReq: 4, perfReq: 84 }
      ]
    },
    {
      id: 'corporate_lawyer', track: 'legal', title: 'Corporate Lawyer', emoji: '🏛️', raises: 0.06,
      req: { smarts: 86, looks: 45, degree: 'law' },
      levels: [
        { title: 'Corporate Associate', salary: 145000, yearsReq: 0, perfReq: 0 },
        { title: 'Corporate Counsel', salary: 220000, yearsReq: 3, perfReq: 66 },
        { title: 'Senior Counsel', salary: 320000, yearsReq: 3, perfReq: 78 },
        { title: 'General Counsel', salary: 520000, yearsReq: 5, perfReq: 88 }
      ]
    },
    {
      id: 'judge', track: 'legal', title: 'Judge', emoji: '🧑‍⚖️', raises: 0.02,
      req: { smarts: 88, looks: 40, degree: 'law' },
      levels: [
        { title: 'Magistrate', salary: 128000, yearsReq: 0, perfReq: 0 },
        { title: 'District Judge', salary: 185000, yearsReq: 4, perfReq: 68 },
        { title: 'Appellate Judge', salary: 232000, yearsReq: 4, perfReq: 80 },
        { title: 'Supreme Court Justice', salary: 298000, yearsReq: 5, perfReq: 90 }
      ]
    },

    /* ---------- ENTERTAINMENT ---------- */
    {
      id: 'youtuber', track: 'entertainment', title: 'YouTuber', emoji: '🎬', raises: 0.08,
      req: { smarts: 35, looks: 55, degree: null },
      levels: [
        { title: 'Micro YouTuber', salary: 14000, yearsReq: 0, perfReq: 0 },
        { title: 'Rising YouTuber', salary: 42000, yearsReq: 2, perfReq: 56 },
        { title: 'Established YouTuber', salary: 128000, yearsReq: 3, perfReq: 70 },
        { title: 'YouTube Mega-Star', salary: 620000, yearsReq: 4, perfReq: 82 },
        { title: 'Media Empire Owner', salary: 1500000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'streamer', track: 'entertainment', title: 'Streamer', emoji: '🎧', raises: 0.08,
      req: { smarts: 30, looks: 45, degree: null },
      levels: [
        { title: 'Variety Streamer', salary: 12000, yearsReq: 0, perfReq: 0 },
        { title: 'Rising Streamer', salary: 38000, yearsReq: 2, perfReq: 56 },
        { title: 'Partnered Streamer', salary: 110000, yearsReq: 3, perfReq: 70 },
        { title: 'Top Streamer', salary: 540000, yearsReq: 4, perfReq: 82 },
        { title: 'Team Owner', salary: 1200000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'actor', track: 'entertainment', title: 'Actor', emoji: '🎭', raises: 0.07,
      req: { smarts: 40, looks: 72, degree: null },
      levels: [
        { title: 'Background Extra', salary: 18000, yearsReq: 0, perfReq: 0 },
        { title: 'Working Actor', salary: 55000, yearsReq: 2, perfReq: 58 },
        { title: 'Supporting Actor', salary: 165000, yearsReq: 3, perfReq: 70 },
        { title: 'Leading Actor', salary: 900000, yearsReq: 4, perfReq: 82 },
        { title: 'Oscar Winner', salary: 2200000, yearsReq: 5, perfReq: 92 }
      ]
    },
    {
      id: 'singer', track: 'entertainment', title: 'Singer', emoji: '🎤', raises: 0.07,
      req: { smarts: 30, looks: 70, degree: null },
      levels: [
        { title: 'Bar Gig Singer', salary: 15000, yearsReq: 0, perfReq: 0 },
        { title: 'Indie Artist', salary: 48000, yearsReq: 2, perfReq: 58 },
        { title: 'Charting Artist', salary: 180000, yearsReq: 3, perfReq: 70 },
        { title: 'Platinum Artist', salary: 880000, yearsReq: 4, perfReq: 82 },
        { title: 'Stadium Tour Headliner', salary: 2500000, yearsReq: 5, perfReq: 92 }
      ]
    },
    {
      id: 'pro_athlete', track: 'entertainment', title: 'Pro Athlete', emoji: '🏀', raises: 0.06,
      req: { smarts: 20, looks: 65, degree: null },
      levels: [
        { title: 'Practice Squad', salary: 45000, yearsReq: 0, perfReq: 0 },
        { title: 'Bench Player', salary: 240000, yearsReq: 2, perfReq: 60 },
        { title: 'Starting Player', salary: 900000, yearsReq: 2, perfReq: 72 },
        { title: 'All-Star', salary: 2400000, yearsReq: 3, perfReq: 84 },
        { title: 'Hall of Famer', salary: 4200000, yearsReq: 4, perfReq: 92 }
      ]
    },
    {
      id: 'model', track: 'entertainment', title: 'Model', emoji: '📸', raises: 0.05,
      req: { smarts: 20, looks: 82, degree: null },
      levels: [
        { title: 'Catalog Model', salary: 24000, yearsReq: 0, perfReq: 0 },
        { title: 'Runway Model', salary: 68000, yearsReq: 2, perfReq: 60 },
        { title: 'Campaign Model', salary: 180000, yearsReq: 3, perfReq: 72 },
        { title: 'Supermodel', salary: 750000, yearsReq: 4, perfReq: 84 },
        { title: 'Fashion Icon', salary: 1500000, yearsReq: 5, perfReq: 92 }
      ]
    },
    {
      id: 'standup_comic', track: 'entertainment', title: 'Stand-up Comic', emoji: '😂', raises: 0.06,
      req: { smarts: 55, looks: 30, degree: null },
      levels: [
        { title: 'Open Mic Comic', salary: 12000, yearsReq: 0, perfReq: 0 },
        { title: 'Club Comic', salary: 38000, yearsReq: 2, perfReq: 56 },
        { title: 'Feature Act', salary: 92000, yearsReq: 3, perfReq: 70 },
        { title: 'Headliner', salary: 320000, yearsReq: 4, perfReq: 82 },
        { title: 'Comedy Legend', salary: 880000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'author', track: 'entertainment', title: 'Author', emoji: '📚', raises: 0.05,
      req: { smarts: 62, looks: 10, degree: null },
      levels: [
        { title: 'Self-Published Author', salary: 11000, yearsReq: 0, perfReq: 0 },
        { title: 'Debut Novelist', salary: 34000, yearsReq: 2, perfReq: 56 },
        { title: 'Bestselling Author', salary: 140000, yearsReq: 3, perfReq: 70 },
        { title: 'Literary Star', salary: 420000, yearsReq: 4, perfReq: 82 },
        { title: 'Literary Institution', salary: 780000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'chef', track: 'entertainment', title: 'Chef', emoji: '🍳', raises: 0.045,
      req: { smarts: 35, looks: 20, degree: null },
      levels: [
        { title: 'Line Cook', salary: 30000, yearsReq: 0, perfReq: 0 },
        { title: 'Sous Chef', salary: 52000, yearsReq: 2, perfReq: 58 },
        { title: 'Head Chef', salary: 82000, yearsReq: 3, perfReq: 70 },
        { title: 'Michelin-Star Chef', salary: 210000, yearsReq: 4, perfReq: 82 },
        { title: 'Celebrity Chef', salary: 620000, yearsReq: 5, perfReq: 90 }
      ]
    },
    {
      id: 'influencer', track: 'entertainment', title: 'Influencer', emoji: '📱', raises: 0.075,
      req: { smarts: 30, looks: 68, degree: null },
      levels: [
        { title: 'Nano Influencer', salary: 9000, yearsReq: 0, perfReq: 0 },
        { title: 'Micro Influencer', salary: 34000, yearsReq: 2, perfReq: 56 },
        { title: 'Mega Influencer', salary: 148000, yearsReq: 3, perfReq: 70 },
        { title: 'Brand Ambassador', salary: 480000, yearsReq: 4, perfReq: 82 },
        { title: 'Lifestyle Empire', salary: 1100000, yearsReq: 5, perfReq: 90 }
      ]
    },

    /* ---------- CRIMINAL ---------- */
    {
      id: 'pickpocket', track: 'criminal', title: 'Pickpocket', emoji: '🫳', raises: 0.08,
      req: { smarts: 25, looks: 30, degree: null },
      levels: [
        { title: 'Petty Pickpocket', salary: 12000, yearsReq: 0, perfReq: 0 },
        { title: 'Street Pickpocket', salary: 28000, yearsReq: 2, perfReq: 55 },
        { title: 'Crew Pickpocket', salary: 52000, yearsReq: 2, perfReq: 68 },
        { title: 'Lift Specialist', salary: 110000, yearsReq: 3, perfReq: 80 }
      ]
    },
    {
      id: 'fence', track: 'criminal', title: 'Fence', emoji: '📦', raises: 0.06,
      req: { smarts: 40, looks: 25, degree: null },
      levels: [
        { title: 'Corner Fence', salary: 24000, yearsReq: 0, perfReq: 0 },
        { title: 'Pawn Fence', salary: 48000, yearsReq: 2, perfReq: 58 },
        { title: 'Black Market Broker', salary: 96000, yearsReq: 3, perfReq: 70 },
        { title: 'Art & Antiques Broker', salary: 240000, yearsReq: 3, perfReq: 82 }
      ]
    },
    {
      id: 'getaway_driver', track: 'criminal', title: 'Getaway Driver', emoji: '🚗', raises: 0.07,
      req: { smarts: 30, looks: 30, degree: null },
      levels: [
        { title: 'Freelance Driver', salary: 22000, yearsReq: 0, perfReq: 0 },
        { title: 'Getaway Driver', salary: 58000, yearsReq: 2, perfReq: 58 },
        { title: 'Crew Wheelman', salary: 125000, yearsReq: 3, perfReq: 72 },
        { title: 'Heist Driver', salary: 320000, yearsReq: 3, perfReq: 84 }
      ]
    },
    {
      id: 'street_pharmacist', track: 'criminal', title: 'Street Pharmacist', emoji: '🧪', raises: 0.08,
      req: { smarts: 45, looks: 30, degree: null },
      levels: [
        { title: 'Corner Dealer', salary: 16000, yearsReq: 0, perfReq: 0 },
        { title: 'Neighborhood Supplier', salary: 72000, yearsReq: 2, perfReq: 56 },
        { title: 'Distribution Manager', salary: 240000, yearsReq: 3, perfReq: 72 },
        { title: 'Supply Chain Boss', salary: 620000, yearsReq: 3, perfReq: 84 }
      ]
    },
    {
      id: 'con_artist', track: 'criminal', title: 'Con Artist', emoji: '🎩', raises: 0.075,
      req: { smarts: 65, looks: 60, degree: null },
      levels: [
        { title: 'Small-Time Hustler', salary: 20000, yearsReq: 0, perfReq: 0 },
        { title: 'Confidence Trickster', salary: 88000, yearsReq: 2, perfReq: 60 },
        { title: 'Long Con Specialist', salary: 260000, yearsReq: 3, perfReq: 74 },
        { title: 'Ponzi Mogul', salary: 900000, yearsReq: 3, perfReq: 86 }
      ]
    },
    {
      id: 'art_thief', track: 'criminal', title: 'Art Thief', emoji: '🖼️', raises: 0.08,
      req: { smarts: 62, looks: 45, degree: null },
      levels: [
        { title: 'Small Gallery Thief', salary: 26000, yearsReq: 0, perfReq: 0 },
        { title: 'Museum Thief', salary: 105000, yearsReq: 2, perfReq: 62 },
        { title: 'Private Collection Thief', salary: 320000, yearsReq: 3, perfReq: 76 },
        { title: 'Masterful Art Thief', salary: 850000, yearsReq: 3, perfReq: 88 }
      ]
    },
    {
      id: 'black_hat', track: 'criminal', title: 'Black Hat Hacker', emoji: '👾', raises: 0.08,
      req: { smarts: 80, looks: 10, degree: null },
      levels: [
        { title: 'Script Kiddie', salary: 14000, yearsReq: 0, perfReq: 0 },
        { title: 'Black Hat Hacker', salary: 82000, yearsReq: 2, perfReq: 60 },
        { title: 'Ransomware Specialist', salary: 280000, yearsReq: 3, perfReq: 74 },
        { title: 'Cybercrime Kingpin', salary: 760000, yearsReq: 3, perfReq: 86 }
      ]
    },
    {
      id: 'cartel_associate', track: 'criminal', title: 'Cartel Associate', emoji: '🕶️', raises: 0.085,
      req: { smarts: 40, looks: 35, degree: null },
      levels: [
        { title: 'Cartel Courier', salary: 28000, yearsReq: 0, perfReq: 0 },
        { title: 'Cartel Associate', salary: 140000, yearsReq: 2, perfReq: 60 },
        { title: 'Regional Operator', salary: 420000, yearsReq: 3, perfReq: 76 },
        { title: 'Cartel Lieutenant', salary: 950000, yearsReq: 3, perfReq: 88 }
      ]
    },
    {
      id: 'contractor', track: 'criminal', title: 'Contractor', emoji: '🕴️', raises: 0.09,
      req: { smarts: 55, looks: 25, degree: null },
      levels: [
        { title: 'Errand Runner', salary: 32000, yearsReq: 0, perfReq: 0 },
        { title: 'Contract Specialist', salary: 180000, yearsReq: 2, perfReq: 62 },
        { title: 'Elite Contractor', salary: 560000, yearsReq: 3, perfReq: 78 },
        { title: 'Legendary Contractor', salary: 1200000, yearsReq: 3, perfReq: 90 }
      ]
    }
  ];

  /* ---------------------------------------------------------------------
     HOUSES  (ascending price)
     --------------------------------------------------------------------- */
  var houses = [
    { id: 'trailer', emoji: '🚐', label: 'Rusty Trailer', price: 18000, beds: 1, baths: 1, sqft: 280, propertyTax: 320, upkeepRate: 0.03, resaleBase: 0.86 },
    { id: 'tiny_condo', emoji: '🏢', label: 'Tiny Condo', price: 85000, beds: 1, baths: 1, sqft: 420, propertyTax: 1500, upkeepRate: 0.02, resaleBase: 1.02 },
    { id: 'suburban_ranch', emoji: '🏡', label: 'Suburban Ranch', price: 235000, beds: 3, baths: 2, sqft: 1450, propertyTax: 3400, upkeepRate: 0.016, resaleBase: 1.05 },
    { id: 'townhouse', emoji: '🏘️', label: 'Brick Townhouse', price: 320000, beds: 3, baths: 2.5, sqft: 1750, propertyTax: 4200, upkeepRate: 0.015, resaleBase: 1.06 },
    { id: 'city_loft', emoji: '🌆', label: 'Downtown City Loft', price: 445000, beds: 2, baths: 2, sqft: 1300, propertyTax: 6100, upkeepRate: 0.014, resaleBase: 1.08 },
    { id: 'farmhouse', emoji: '🌻', label: 'Restored Farmhouse', price: 520000, beds: 4, baths: 3, sqft: 2400, propertyTax: 5200, upkeepRate: 0.02, resaleBase: 1.04 },
    { id: 'beach_cottage', emoji: '🌊', label: 'Beach Cottage', price: 690000, beds: 3, baths: 2, sqft: 1600, propertyTax: 8900, upkeepRate: 0.022, resaleBase: 1.1 },
    { id: 'lake_house', emoji: '🛶', label: 'Lake House', price: 780000, beds: 4, baths: 3, sqft: 2200, propertyTax: 9400, upkeepRate: 0.021, resaleBase: 1.09 },
    { id: 'brownstone', emoji: '🧱', label: 'Historic Brownstone', price: 1250000, beds: 5, baths: 4, sqft: 3600, propertyTax: 15800, upkeepRate: 0.018, resaleBase: 1.12 },
    { id: 'haunted_mansion', emoji: '👻', label: 'Haunted Mansion', price: 1450000, beds: 9, baths: 6, sqft: 8200, propertyTax: 11000, upkeepRate: 0.028, resaleBase: 0.72 },
    { id: 'ski_chalet', emoji: '🎿', label: 'Alpine Ski Chalet', price: 1900000, beds: 6, baths: 5, sqft: 4200, propertyTax: 19600, upkeepRate: 0.019, resaleBase: 1.1 },
    { id: 'glass_penthouse', emoji: '🏙️', label: 'Glass Penthouse', price: 3200000, beds: 4, baths: 4, sqft: 3900, propertyTax: 38200, upkeepRate: 0.017, resaleBase: 1.14 },
    { id: 'vineyard_estate', emoji: '🍷', label: 'Vineyard Estate', price: 5400000, beds: 7, baths: 7, sqft: 7400, propertyTax: 58000, upkeepRate: 0.02, resaleBase: 1.12 },
    { id: 'malibu_beach', emoji: '🏖️', label: 'Malibu Beach House', price: 8900000, beds: 6, baths: 6, sqft: 6100, propertyTax: 96000, upkeepRate: 0.018, resaleBase: 1.16 },
    { id: 'manhattan_mansion', emoji: '🏛️', label: 'The Manhattan Mansion', price: 14500000, beds: 9, baths: 8, sqft: 11400, propertyTax: 574174, upkeepRate: 0.016, resaleBase: 1.18 },
    { id: 'private_island', emoji: '🏝️', label: 'Private Island', price: 27500000, beds: 5, baths: 5, sqft: 6800, propertyTax: 210000, upkeepRate: 0.025, resaleBase: 1.15 },
    { id: 'actual_castle', emoji: '🏰', label: 'Actual Castle', price: 42000000, beds: 22, baths: 14, sqft: 48000, propertyTax: 380000, upkeepRate: 0.022, resaleBase: 1.05 },
    { id: 'space_station', emoji: '🛰️', label: 'Decommissioned Space Station', price: 60000000, beds: 2, baths: 1, sqft: 900, propertyTax: 0, upkeepRate: 0.03, resaleBase: 1.3 }
  ];

  /* ---------------------------------------------------------------------
     CARS  (ascending price)
     --------------------------------------------------------------------- */
  var cars = [
    { id: 'used_sedan', emoji: '🚙', label: 'Used Sedan', price: 1500, conditionDecay: 4, resaleBase: 0.55, tier: 'beater' },
    { id: 'handmedown_hatchback', emoji: '🚗', label: 'Hand-Me-Down Hatchback', price: 3200, conditionDecay: 3, resaleBase: 0.6, tier: 'beater' },
    { id: 'reliable_corolla', emoji: '🚕', label: 'Reliable Corolla', price: 9000, conditionDecay: 2, resaleBase: 0.72, tier: 'beater' },
    { id: 'family_minivan', emoji: '🚐', label: 'Family Minivan', price: 16000, conditionDecay: 2, resaleBase: 0.68, tier: 'normal' },
    { id: 'electric_compact', emoji: '⚡', label: 'Electric Compact', price: 27000, conditionDecay: 1, resaleBase: 0.6, tier: 'normal' },
    { id: 'pickup_truck', emoji: '🛻', label: 'Pickup Truck', price: 38000, conditionDecay: 2, resaleBase: 0.74, tier: 'normal' },
    { id: 'suv', emoji: '🚙', label: 'Three-Row SUV', price: 52000, conditionDecay: 2, resaleBase: 0.7, tier: 'normal' },
    { id: 'vintage_muscle', emoji: '🏎️', label: 'Vintage Muscle Car', price: 64000, conditionDecay: 1, resaleBase: 0.95, tier: 'nice' },
    { id: 'convertible', emoji: '🕶️', label: 'Weekend Convertible', price: 78000, conditionDecay: 2, resaleBase: 0.72, tier: 'nice' },
    { id: 'monster_truck', emoji: '🛞', label: 'Monster Truck', price: 95000, conditionDecay: 3, resaleBase: 0.65, tier: 'nice' },
    { id: 'luxury_sedan', emoji: '🚘', label: 'Luxury Sedan', price: 120000, conditionDecay: 2, resaleBase: 0.66, tier: 'luxury' },
    { id: 'sports_coupe', emoji: '🏁', label: 'Sports Coupe', price: 165000, conditionDecay: 2, resaleBase: 0.7, tier: 'luxury' },
    { id: 'limousine', emoji: '🧑‍✈️', label: 'Stretch Limousine', price: 210000, conditionDecay: 2, resaleBase: 0.58, tier: 'luxury' },
    { id: 'electric_hypercar', emoji: '🔌', label: 'Electric Hypercar', price: 320000, conditionDecay: 1, resaleBase: 0.62, tier: 'luxury' },
    { id: 'classic_ferrari', emoji: '🐎', label: 'Classic Ferrari', price: 620000, conditionDecay: 1, resaleBase: 0.94, tier: 'hyper' },
    { id: 'exotic_supercar', emoji: '🔥', label: 'Exotic Supercar', price: 1150000, conditionDecay: 1, resaleBase: 0.75, tier: 'hyper' },
    { id: 'hypercar', emoji: '💨', label: 'Hypercar', price: 2400000, conditionDecay: 1, resaleBase: 0.8, tier: 'hyper' },
    { id: 'private_jet_car', emoji: '✈️', label: 'Custom Jet-Engined Car', price: 5000000, conditionDecay: 1, resaleBase: 0.5, tier: 'hyper' }
  ];

  /* ---------------------------------------------------------------------
     CRIMES
     --------------------------------------------------------------------- */
  var crimes = [
    {
      id: 'pickpocket', emoji: '🫳', label: 'Pickpocket', minAge: 8, maxAge: 90,
      rewards: [20, 240], fine: [50, 400], jailYears: [0, 1], risk: 0.35,
      description: 'Lift a wallet from someone who is definitely not paying attention.'
    },
    {
      id: 'shoplift', emoji: '🍫', label: 'Shoplifting', minAge: 10, maxAge: 85,
      rewards: [15, 400], fine: [100, 900], jailYears: [0, 1], risk: 0.45,
      description: 'Five-finger discount on something you do not need.'
    },
    {
      id: 'car_theft', emoji: '🔓', label: 'Grand Theft Auto', minAge: 14, maxAge: 80,
      rewards: [4000, 42000], fine: [3000, 25000], jailYears: [1, 5], risk: 0.6,
      description: 'A car with the keys in it is basically an invitation.'
    },
    {
      id: 'burglary', emoji: '🪟', label: 'Burglary', minAge: 14, maxAge: 85,
      rewards: [2500, 60000], fine: [5000, 40000], jailYears: [1, 7], risk: 0.5,
      description: 'Break into a fancy house and take the fancy stuff.'
    },
    {
      id: 'identity_theft', emoji: '🪪', label: 'Identity Theft', minAge: 16, maxAge: 85,
      rewards: [12000, 180000], fine: [15000, 120000], jailYears: [2, 10], risk: 0.55,
      description: 'Become someone else. Someone with better credit.'
    },
    {
      id: 'ponzi_scheme', emoji: '📉', label: 'Ponzi Scheme', minAge: 18, maxAge: 85,
      rewards: [150000, 2400000], fine: [200000, 1800000], jailYears: [4, 15], risk: 0.7,
      description: 'The returns are guaranteed. The guarantees are fictional.'
    },
    {
      id: 'bank_heist', emoji: '💰', label: 'Bank Heist', minAge: 18, maxAge: 75,
      rewards: [100000, 2000000], fine: [50000, 400000], jailYears: [5, 20], risk: 0.8,
      description: 'It is not a bank robbery if you never say the word "gun". Legally distinct.'
    }
  ];

  /* ---------------------------------------------------------------------
     PETS
     --------------------------------------------------------------------- */
  var pets = [
    { type: 'Dog', emoji: '🐕', cost: 800, lifespan: 13 },
    { type: 'Cat', emoji: '🐈', cost: 500, lifespan: 15 },
    { type: 'Parrot', emoji: '🦜', cost: 1200, lifespan: 45 },
    { type: 'Hamster', emoji: '🐹', cost: 60, lifespan: 3 },
    { type: 'Goldfish', emoji: '🐟', cost: 15, lifespan: 2 },
    { type: 'Snake', emoji: '🐍', cost: 400, lifespan: 20 },
    { type: 'Rabbit', emoji: '🐰', cost: 150, lifespan: 9 },
    { type: 'Ferret', emoji: '🦡', cost: 350, lifespan: 8 },
    { type: 'Turtle', emoji: '🐢', cost: 900, lifespan: 60 },
    { type: 'Horse', emoji: '🐴', cost: 6500, lifespan: 28 }
  ];

  /* ---------------------------------------------------------------------
     ACTIVITY METADATA (UI copy + prices)
     --------------------------------------------------------------------- */
  var activities = {
    gym: { id: 'gym', emoji: '🏋️', label: 'Gym', sub: 'Lift heavy things, feel briefly immortal', cost: 25 },
    library: { id: 'library', emoji: '📚', label: 'Library', sub: 'Read books on purpose', cost: 0 },
    meditate: { id: 'meditate', emoji: '🧘', label: 'Meditation', sub: 'Clear your mind (or try)', cost: 0 },
    doctor: { id: 'doctor', emoji: '🩹', label: 'Doctor', sub: 'Visit a doctor', cost: 200 },
    surgery: { id: 'surgery', emoji: '💉', label: 'Plastic Surgery', sub: 'Get a new face, sort of', cost: 8000 },
    salon: { id: 'salon', emoji: '💅', label: 'Salon & Spa', sub: 'Get a makeover', cost: 120 },
    lottery: { id: 'lottery', emoji: '🎟️', label: 'Lottery', sub: 'Buy a lottery ticket', cost: 20 },
    casino: { id: 'casino', emoji: '🃏', label: 'Casino', sub: 'Blackjack and High-Low', cost: 100 },
    crime: { id: 'crime', emoji: '🚨', label: 'Crime', sub: 'Commit a crime (probably)', cost: 0 },
    study: { id: 'study', emoji: '✏️', label: 'Study Harder', sub: 'Hit the books', cost: 0 },
    work: { id: 'work', emoji: '💼', label: 'Work Harder', sub: 'Impress the boss', cost: 0 },
    raise: { id: 'raise', emoji: '📈', label: 'Ask for a Raise', sub: 'Demand slightly more money', cost: 0 },
    retire: { id: 'retire', emoji: '🪑', label: 'Retire', sub: 'Fin: stop working forever', cost: 0 },
    walk: { id: 'walk', emoji: '🚶', label: 'Walk in the Park', sub: 'Touch grass, literally', cost: 0 },
    vacation: { id: 'vacation', emoji: '🏖️', label: 'Vacation', sub: 'Go somewhere with a beach', cost: 1500 },
    charity: { id: 'charity', emoji: '🤲', label: 'Charity', sub: 'Give money away for karma', cost: 500 }
  };

  window.BitSim.data.careers = careers;
  window.BitSim.data.houses = houses;
  window.BitSim.data.cars = cars;
  window.BitSim.data.crimes = crimes;
  window.BitSim.data.pets = pets;
  window.BitSim.data.activities = activities;
})();

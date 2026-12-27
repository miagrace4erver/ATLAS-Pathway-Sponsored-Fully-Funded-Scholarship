(() => {
  "use strict";

  const universities = Array.isArray(window.PATHWAY_UNIVERSITIES)
    ? window.PATHWAY_UNIVERSITIES
    : [];
  const countries = Array.isArray(window.PATHWAY_COUNTRIES)
    ? window.PATHWAY_COUNTRIES
    : [];
  const programmeCatalogue = Array.isArray(window.PATHWAY_PROGRAMME_CATALOGUE)
    ? window.PATHWAY_PROGRAMME_CATALOGUE
    : [];
  const educationSystems = window.PATHWAY_EDUCATION_SYSTEMS || {};
  const catalogueSearchIndex = new Map();
  const ENROLLMENT_SERVICE_FEE = Object.freeze({ amountMinor: 500, currency: "USD" });
  const formatMoney = (amountMinor, currency) => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
  const genericEducationSystem = {
    lower: "Lower secondary education",
    upper: "Upper secondary education",
    upperLabel: "Upper secondary / equivalent pathway",
    streams: ["Academic upper-secondary pathway", "Technical and vocational pathway", "Other recognised upper-secondary pathway"],
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];
  const escapeHTML = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const humanName = (value) => value.replace(/([a-z])([A-Z])/g, "$1 $2");

  // Broad discovery groups are organized toward ISCED-F subject areas; individual
  // programme availability and qualification level must still be confirmed locally.
  // 25 academic families × 15 distinct course names = 375 base catalogue entries.
  const courseFamilies = [
    [
      "Computing & digital systems",
      "Computer Science|Information Technology|Artificial Intelligence|Machine Learning|Software Engineering|Cybersecurity|Data Science|Computer Engineering|Cloud Computing|Human-Computer Interaction|Information Systems|Computer Networks|Database Systems|Web Development|Game Development",
    ],
    [
      "Engineering",
      "Civil Engineering|Electrical Engineering|Mechanical Engineering|Chemical Engineering|Aerospace Engineering|Biomedical Engineering|Mechatronics Engineering|Materials Engineering|Structural Engineering|Environmental Engineering|Industrial Engineering|Automotive Engineering|Petroleum Engineering|Marine Engineering|Geotechnical Engineering",
    ],
    [
      "Medicine & clinical science",
      "Medicine|Dentistry|Veterinary Medicine|Clinical Laboratory Science|Biomedical Science|Anatomy|Physiology|Medical Imaging|Radiography|Clinical Psychology|Surgical Science|Optometry|Emergency Medicine|Pathology|Medical Microbiology",
    ],
    [
      "Nursing & allied health",
      "Nursing|Midwifery|Physiotherapy|Occupational Therapy|Speech and Language Therapy|Nutrition and Dietetics|Medical Rehabilitation|Health Informatics|Health Administration|Health Education|Community Health|Respiratory Therapy|Diagnostic Sonography|Audiology|Medical Social Work",
    ],
    [
      "Pharmacy & pharmaceutical science",
      "Pharmacy|Pharmaceutical Science|Pharmacology|Clinical Pharmacy|Pharmaceutical Chemistry|Drug Discovery|Pharmacognosy|Toxicology|Medicinal Chemistry|Pharmacy Practice|Pharmaceutical Biotechnology|Regulatory Science|Pharmacotherapy|Drug Safety|Pharmaceutical Analysis",
    ],
    [
      "Public & population health",
      "Public Health|Epidemiology|Global Health|Environmental Health|Health Policy|Health Promotion|Biostatistics|Health Economics|Infectious Disease Control|Occupational Health|Reproductive Health|Health Systems Management|One Health|Health Research|Community Epidemiology",
    ],
    [
      "Business & management",
      "Business Administration|International Business|Entrepreneurship|Project Management|Operations Management|Human Resource Management|Marketing Management|Supply Chain Management|Strategic Management|Business Analytics|Innovation Management|Small Business Management|Corporate Governance|Quality Management|Organizational Leadership",
    ],
    [
      "Accounting, finance & economics",
      "Accounting|Finance|Economics|Development Economics|Econometrics|Banking|Actuarial Science|Taxation|Financial Technology|Investment Management|International Economics|Public Finance|Auditing|Insurance and Risk Management|Financial Mathematics",
    ],
    [
      "Law, policy & international affairs",
      "Law|International Relations|Political Science|Public Policy|International Law|Human Rights|Diplomacy|Criminology|Public Administration|Security Studies|Conflict Resolution|Comparative Politics|Governance|Migration Studies|Legal Studies",
    ],
    [
      "Education & learning sciences",
      "Education|Early Childhood Education|Primary Education|Secondary Education|Special Education|Educational Psychology|Curriculum Studies|Educational Technology|Higher Education|Science Education|Mathematics Education|Teacher Education|Literacy Education|Education Policy|Technical and Vocational Education",
    ],
    [
      "Psychology & social sciences",
      "Psychology|Sociology|Social Work|Anthropology|Social Policy|Human Geography|Demography|Counselling|Cognitive Science|Gender Studies|Family Studies|Community Development|Social Research|Behavioural Science|Peace and Development Studies",
    ],
    [
      "Architecture, planning & design",
      "Architecture|Urban Planning|Landscape Architecture|Interior Architecture|Urban Design|Construction Management|Quantity Surveying|Real Estate|Housing Studies|Transport Planning|Regional Planning|Building Technology|Sustainable Design|Heritage Conservation|Spatial Design",
    ],
    [
      "Media, communication & journalism",
      "Media Studies|Communication Studies|Journalism|Public Relations|Digital Media|Film Studies|Broadcast Production|Strategic Communication|Advertising|Documentary Production|Science Communication|Photojournalism|Media Management|Publishing|Content Design",
    ],
    [
      "Agriculture & food systems",
      "Agriculture|Agribusiness|Agricultural Economics|Animal Science|Crop Science|Food Science|Food Technology|Horticulture|Soil Science|Fisheries Science|Forestry|Agricultural Engineering|Plant Pathology|Food Security|Livestock Production",
    ],
    [
      "Environment, climate & sustainability",
      "Environmental Science|Climate Science|Environmental Management|Ecology|Conservation Biology|Marine Science|Sustainability Studies|Water Resources Management|Renewable Resource Management|Disaster Risk Management|Earth Systems Science|Biodiversity Science|Coastal Management|Climate Policy|Natural Resource Economics",
    ],
    [
      "Biological & life sciences",
      "Biology|Biotechnology|Molecular Biology|Genetics|Microbiology|Biochemistry|Cell Biology|Neuroscience|Immunology|Bioinformatics|Evolutionary Biology|Marine Biology|Plant Biology|Zoology|Biophysics",
    ],
    [
      "Chemistry, materials & laboratory science",
      "Chemistry|Applied Chemistry|Analytical Chemistry|Organic Chemistry|Inorganic Chemistry|Physical Chemistry|Materials Science|Polymer Science|Forensic Science|Nanoscience|Laboratory Medicine|Chemical Biology|Electrochemistry|Surface Science|Crystallography",
    ],
    [
      "Physics, earth & space science",
      "Physics|Applied Physics|Astrophysics|Astronomy|Geology|Geophysics|Meteorology|Oceanography|Planetary Science|Seismology|Atmospheric Science|Paleontology|Space Science|Earth Observation|Remote Sensing",
    ],
    [
      "Mathematics & statistics",
      "Mathematics|Applied Mathematics|Statistics|Mathematical Modelling|Operations Research|Computational Mathematics|Pure Mathematics|Probability|Quantitative Finance|Actuarial Mathematics|Numerical Analysis|Mathematical Physics|Statistical Computing|Data Analytics|Biomathematics",
    ],
    [
      "Humanities, history & philosophy",
      "History|Philosophy|Archaeology|Classical Studies|Religious Studies|Ethics|Cultural Studies|African Studies|Art History|Intellectual History|Museum Studies|Heritage Studies|Literature|Linguistics|Translation Studies",
    ],
    [
      "Languages & regional studies",
      "English Language|French Studies|Spanish Studies|Arabic Studies|Chinese Studies|Japanese Studies|Korean Studies|German Studies|Portuguese Studies|Russian Studies|Swahili Studies|Applied Linguistics|Language Education|Comparative Literature|Interpretation Studies",
    ],
    [
      "Hospitality, tourism & events",
      "Hospitality Management|Tourism Management|Event Management|Hotel Administration|Culinary Arts|Travel Operations|Destination Management|Resort Management|Food Service Management|Cultural Tourism|Sustainable Tourism|Airline Management|Convention Management|Leisure Studies|Tourism Economics",
    ],
    [
      "Logistics, transport & maritime studies",
      "Logistics|Supply Chain Analytics|Transport Management|Maritime Studies|Port Management|Aviation Management|Railway Engineering|Shipping and Trade|Procurement|Freight Systems|Fleet Management|International Logistics|Traffic Engineering|Airport Operations|Commercial Maritime Law",
    ],
    [
      "Energy, robotics & emerging technology",
      "Renewable Energy Engineering|Energy Systems|Solar Energy Technology|Wind Energy Engineering|Nuclear Engineering|Robotics|Autonomous Systems|Control Engineering|Power Systems|Energy Economics|Smart Grids|Battery Technology|Hydrogen Energy|Industrial Automation|Human-Robot Interaction",
    ],
    [
      "Creative arts, music & performance",
      "Fine Arts|Graphic Design|Visual Communication|Animation|Interaction Design|Product Design|Fashion Design|Textile Design|Music|Music Technology|Theatre Studies|Dance|Creative Writing|Illustration|Arts Management",
    ],
  ].map(([name, raw]) => ({ name, courses: raw.split("|") }));
  const allCourses = courseFamilies.flatMap((family) =>
    family.courses.map((name) => ({ name, field: family.name })),
  );

  const courseNames = new Set(allCourses.map((course) => course.name));
  const currentLevels = [
    {
      value: "Junior High School (JHS)",
      mark: "JH",
      note: "Junior high school",
    },
    {
      value: "Senior High School (SHS)",
      mark: "SH",
      note: "Senior high school",
    },
    {
      value: "Technical & Vocational Education",
      mark: "TV",
      note: "Technical or vocational training",
    },
    { value: "Certificate", mark: "CE", note: "Certificate study" },
    { value: "Diploma", mark: "DP", note: "Completed diploma study" },
    {
      value: "Higher National Diploma",
      mark: "HND",
      note: "Higher national diploma completed",
    },
    { value: "Undergraduate", mark: "UG", note: "Current undergraduate study" },
    {
      value: "Bachelor's Degree",
      mark: "BA",
      note: "Bachelor's degree completed",
    },
    { value: "Postgraduate", mark: "PG", note: "Postgraduate study" },
    { value: "Master's Degree", mark: "MA", note: "Master's degree completed" },
    { value: "Doctoral Degree", mark: "DR", note: "Doctoral study" },
    { value: "PhD", mark: "Ph", note: "Doctor of Philosophy" },
    { value: "Other", mark: "+", note: "Enter another qualification" },
  ];
  const secondaryFields = [
    "General Science",
    "General Arts & Humanities",
    "Business",
    "Visual Arts",
    "Home Economics & Hospitality",
    "Agricultural Science",
    "Information & Communication Technology",
    "Technical & Engineering Studies",
    "Building & Construction",
    "Electrical & Electronic Studies",
    "Automotive Studies",
    "Fashion & Textiles",
    "Applied Science",
    "Languages & Communication",
    "Social & Civic Studies",
    "Other secondary pathway",
  ];
  const secondaryCourses = {
    "General Science":
      "Core Mathematics|Elective Mathematics|Integrated Science|General Science|Biology|Chemistry|Physics|Computer Studies|Environmental Studies|Agricultural Science|Technical Drawing|Robotics and Applied Technology",
    "General Arts & Humanities":
      "English Language and Literature|History|Geography|Government and Civics|French Language|World Religions|Music Studies|Visual Communication|Philosophy and Ethics|African Studies|Creative Writing|Social Studies",
    Business:
      "Accounting Principles|Business Management|Economics|Marketing|Entrepreneurship|Business Mathematics|Office Administration|Financial Literacy|Banking Studies|Business Communication|E-Commerce Foundations|Supply Chain Basics",
    "Visual Arts":
      "Drawing and Painting|Sculpture|Graphic Design Foundations|Ceramics|Textile Art|Photography|Printmaking|Art History|Digital Illustration|Product Design Foundations|Visual Communication|Creative Portfolio",
    "Home Economics & Hospitality":
      "Food and Nutrition|Culinary Foundations|Hospitality Studies|Clothing and Textiles|Family and Consumer Science|Food Safety|Baking and Pastry|Event Service|Interior Decoration|Child Development|Catering Practice|Home Management",
    "Agricultural Science":
      "Crop Production|Animal Husbandry|Soil and Water Conservation|Horticulture|Agribusiness Foundations|Agricultural Technology|Food Systems|Farm Management|Fisheries Studies|Forestry Foundations|Climate-Smart Agriculture|Agricultural Science",
    "Information & Communication Technology":
      "Digital Literacy|Information and Communication Technology|Computer Applications|Web Foundations|Programming Fundamentals|Data and Spreadsheets|Computer Hardware|Networking Foundations|Digital Media|Cyber Safety|Database Foundations|Applied Technology",
    "Technical & Engineering Studies":
      "Technical Drawing|Engineering Science|Materials and Workshop Practice|Mechatronics Foundations|Manufacturing Technology|Applied Electricity|Electronics Foundations|Welding and Fabrication|Automotive Technology|Renewable Energy Basics|Robotics and Applied Technology|Engineering-related Technical Studies",
    "Building & Construction":
      "Building Technology|Construction Drawing|Carpentry and Joinery|Masonry Foundations|Plumbing Technology|Quantity Surveying Foundations|Construction Safety|Surveying Basics|Civil Works Practice|Interior Construction|Materials Testing|Construction Management Foundations",
    "Electrical & Electronic Studies":
      "Electrical Installation|Electronics|Circuit Fundamentals|Electrical Machines|Solar Installation Foundations|Telecommunications Basics|Control Systems Foundations|Electrical Safety|Digital Electronics|Power Systems Foundations|Instrumentation Basics|Applied Electricity",
    "Automotive Studies":
      "Automotive Servicing|Vehicle Electrical Systems|Engine Fundamentals|Automotive Diagnostics|Automotive Body Repair|Vehicle Maintenance|Motorcycle Technology|Automotive Workshop Practice|Transport Technology|Hybrid Vehicle Foundations|Automotive Parts Management|Automotive Technology",
    "Fashion & Textiles":
      "Fashion Design Foundations|Garment Construction|Pattern Drafting|Textile Science|Fashion Illustration|Clothing and Textiles|Fashion Merchandising|Sewing Technology|Surface Design|Costume Studies|Textile Production|Fashion Portfolio",
    "Applied Science":
      "Laboratory Skills|Applied Biology|Applied Chemistry|Applied Physics|Biotechnology Foundations|Food Science Foundations|Environmental Monitoring|Health Science Foundations|Forensic Science Foundations|Science Communication|Medical Laboratory Foundations|Scientific Research Methods",
    "Languages & Communication":
      "English Language|French Language|Spanish Language|Arabic Language|Chinese Language Foundations|Applied Linguistics Foundations|Public Speaking|Media and Communication|Translation Foundations|Language Education|Journalism Foundations|Professional Writing",
    "Social & Civic Studies":
      "Social Studies|Psychology Foundations|Sociology Foundations|Civic Education|Community Development|Human Geography|Peace Studies|Public Administration Foundations|Social Research|Gender Studies Foundations|Criminology Foundations|International Relations Foundations",
    "Other secondary pathway":
      "General Science|Business|Technical Studies|Vocational Studies|Creative Arts|Agricultural Science|Information and Communication Technology|General Arts & Humanities",
  };
  const technicalFields = [
    "Electrical installation & power",
    "Welding & fabrication",
    "Automotive servicing",
    "Building & carpentry",
    "Plumbing & water systems",
    "Information technology",
    "Renewable energy systems",
    "Fashion & garment making",
    "Catering & food production",
    "Agriculture & food systems",
    "Health support services",
    "Construction technology",
    "Electronics & telecommunications",
    "Refrigeration & air conditioning",
    "Creative media production",
    "Other technical or vocational field",
  ];
  const technicalCourses = {
    "Electrical installation & power":
      "Electrical Installation|Electrical Maintenance|Power Systems Foundations|Solar Installation|Electrical Safety Practice|Building Wiring|Industrial Electrical Foundations|Electrical Machines|Energy Systems Technology|Smart Grid Foundations|Electrical Inspection|Appliance Repair",
    "Welding & fabrication":
      "Welding and Fabrication|Metal Fabrication|Arc Welding|Gas Welding|Sheet Metal Work|Pipe Fitting|Metalwork Drawing|Workshop Safety|Structural Steelwork|Machining Foundations|Fabrication Quality Control|Industrial Maintenance",
    "Automotive servicing":
      "Automotive Servicing|Vehicle Maintenance|Automotive Diagnostics|Engine Repair|Vehicle Electrical Systems|Automotive Body Repair|Motorcycle Servicing|Brake and Suspension Systems|Automotive Workshop Practice|Hybrid Vehicle Foundations|Fleet Maintenance|Automotive Parts Management",
    "Building & carpentry":
      "Carpentry and Joinery|Building Technology|Masonry Practice|Construction Drawing|Roofing Technology|Cabinet Making|Furniture Production|Construction Site Practice|Concrete Technology|Interior Construction|Building Maintenance|Construction Safety",
    "Plumbing & water systems":
      "Plumbing Technology|Water Systems Installation|Pipework Practice|Sanitation Technology|Water Pump Maintenance|Drainage Systems|Water Quality Foundations|Irrigation Technology|Plumbing Inspection|Building Services Foundations|Leak Detection|Water Resource Operations",
    "Information technology":
      "Information Technology|Computer Hardware Support|Computer Networks|Web Development|Database Systems|Digital Support Services|Cybersecurity Foundations|Cloud Computing|Computer Applications|User Experience Foundations|IT Project Support|Systems Administration Foundations",
    "Renewable energy systems":
      "Renewable Energy Engineering|Solar Energy Technology|Wind Energy Foundations|Battery Technology|Energy Systems|Hydrogen Energy Foundations|Solar Installation|Energy Efficiency|Power Systems|Renewable Resource Management|Smart Grids|Sustainable Energy Operations",
    "Fashion & garment making":
      "Fashion Design|Garment Construction|Pattern Drafting|Textile Production|Sewing Technology|Fashion Illustration|Clothing and Textiles|Fashion Merchandising|Costume Construction|Surface Design|Apparel Quality Control|Fashion Portfolio",
    "Catering & food production":
      "Catering and Food Production|Culinary Arts|Food Safety|Food Preparation|Bakery Practice|Pastry Production|Hospitality Operations|Food Service Management|Nutrition Foundations|Menu Planning|Food Technology|Event Catering",
    "Agriculture & food systems":
      "Agriculture|Crop Production|Animal Science|Agribusiness|Horticulture|Agricultural Engineering|Fisheries Science|Food Science|Soil Science|Forestry|Food Security|Farm Management",
    "Health support services":
      "Community Health|Health Administration|Medical Social Work|Clinical Laboratory Science|Medical Imaging|Nutrition and Dietetics|Health Education|First Aid Practice|Pharmacy Support|Patient Care Foundations|Health Informatics|Public Health",
    "Construction technology":
      "Construction Management|Quantity Surveying|Building Technology|Surveying|Civil Engineering Foundations|Structural Materials|Construction Drawing|Transport Planning Foundations|Geotechnical Foundations|Project Site Management|Construction Safety|Sustainable Design",
    "Electronics & telecommunications":
      "Electronics|Computer Networks|Telecommunications Systems|Digital Electronics|Circuit Design Foundations|Radio Systems|Embedded Systems|Control Engineering|Instrumentation|Network Cabling|Signal Processing Foundations|Computer Engineering",
    "Refrigeration & air conditioning":
      "Refrigeration Technology|Air Conditioning Systems|Climate Control|Cooling Systems Maintenance|Building Services Engineering|Electrical Installation|Energy Efficiency|Mechanical Engineering Foundations|Thermal Systems|Heat Pump Technology|Ventilation Systems|Industrial Maintenance",
    "Creative media production":
      "Digital Media|Graphic Design|Film Production|Broadcast Production|Animation|Photography|Audio Production|Visual Communication|Web Development|Digital Illustration|Media Studies|Content Design",
    "Other technical or vocational field":
      "Technical and Vocational Education|Applied Technology|Engineering Science|Digital Literacy|Workshop Practice|Professional Skills|Technical Drawing|Safety Practice",
  };

  const certificateFields = [
    "Business & office practice",
    "Digital & information technology",
    "Health support & community care",
    "Agriculture & food production",
    "Hospitality & culinary arts",
    "Electrical & mechanical practice",
    "Construction & property",
    "Education & childcare",
    "Design & textiles",
    "Laboratory & applied science",
    "Logistics & transport",
    "Other certificate field",
  ];
  const certificateCourses = {
    "Business & office practice":
      "Accounting|Office Administration|Bookkeeping|Business Communication|Customer Service|Entrepreneurship|Records Management|Payroll Practice|Retail Operations|Financial Literacy|Marketing Foundations|Business Administration",
    "Digital & information technology":
      "Information Technology|Computer Applications|Computer Hardware|Web Development|Computer Networks|Database Systems|Cybersecurity|Cloud Computing|Digital Media|User Experience Foundations|Data Analytics|IT Support",
    "Health support & community care":
      "Community Health|Health Education|Medical Social Work|Nutrition and Dietetics|Patient Care Foundations|Public Health|Health Administration|First Aid Practice|Child Development|Community Development|Health Informatics|Social Work",
    "Agriculture & food production":
      "Agriculture|Crop Science|Animal Science|Horticulture|Food Science|Agribusiness|Food Technology|Soil Science|Fisheries Science|Forestry|Food Security|Agricultural Economics",
    "Hospitality & culinary arts":
      "Hospitality Management|Culinary Arts|Food Safety|Baking and Pastry|Event Management|Hotel Administration|Tourism Management|Food Service Management|Travel Operations|Catering and Food Production|Leisure Studies|Destination Management",
    "Electrical & mechanical practice":
      "Electrical Installation|Electrical Engineering|Mechanical Engineering|Automotive Servicing|Welding and Fabrication|Electronics|Mechatronics Engineering|Industrial Automation|Power Systems|Refrigeration Technology|Materials Engineering|Workshop Practice",
    "Construction & property":
      "Building Technology|Construction Management|Quantity Surveying|Carpentry and Joinery|Masonry Practice|Real Estate|Urban Planning|Interior Architecture|Surveying|Landscape Architecture|Construction Safety|Facilities Management",
    "Education & childcare":
      "Early Childhood Education|Education|Teacher Education|Child Development|Primary Education|Special Education|Educational Technology|Literacy Education|Education Policy|Community Education|Learning Support|Teaching Practice",
    "Design & textiles":
      "Graphic Design|Fashion Design|Textile Design|Visual Communication|Product Design|Illustration|Photography|Interior Architecture|Animation|Creative Writing|Arts Management|Digital Illustration",
    "Laboratory & applied science":
      "Clinical Laboratory Science|Applied Chemistry|Biotechnology|Medical Laboratory Foundations|Food Science|Environmental Science|Laboratory Medicine|Biochemistry|Microbiology|Applied Physics|Forensic Science|Materials Science",
    "Logistics & transport":
      "Logistics|Procurement|Supply Chain Management|Transport Management|Aviation Management|Maritime Studies|Port Management|Freight Systems|Fleet Management|Shipping and Trade|Airport Operations|Traffic Engineering",
    "Other certificate field":
      "Professional Skills|Applied Studies|Technical and Vocational Education|Foundation Studies|Community Development|Workplace Learning",
  };
  const foundationFields = [
    "Science & mathematics foundation",
    "Computing foundation",
    "Engineering foundation",
    "Health & life sciences foundation",
    "Business foundation",
    "Arts & humanities foundation",
    "Social sciences foundation",
    "Creative arts foundation",
    "Agriculture & environment foundation",
    "Language & academic English",
    "Other foundation pathway",
  ];
  const foundationCourses = {
    "Science & mathematics foundation":
      "Foundation in Mathematics|Foundation in Biology|Foundation in Chemistry|Foundation in Physics|Foundation in General Science|Foundation in Statistics|Foundation in Environmental Science|Foundation in Laboratory Science",
    "Computing foundation":
      "Foundation in Computer Science|Foundation in Information Technology|Foundation in Data Science|Foundation in Software Engineering|Foundation in Cybersecurity|Foundation in Computer Networks|Foundation in Artificial Intelligence|Foundation in Digital Systems",
    "Engineering foundation":
      "Foundation in Engineering|Foundation in Civil Engineering|Foundation in Mechanical Engineering|Foundation in Electrical Engineering|Foundation in Chemical Engineering|Foundation in Materials Science|Foundation in Engineering Design|Foundation in Applied Technology",
    "Health & life sciences foundation":
      "Foundation in Health Sciences|Foundation in Medicine|Foundation in Nursing|Foundation in Public Health|Foundation in Biomedical Science|Foundation in Pharmacy|Foundation in Biology|Foundation in Nutrition",
    "Business foundation":
      "Foundation in Business|Foundation in Accounting|Foundation in Finance|Foundation in Economics|Foundation in Marketing|Foundation in Business Analytics|Foundation in Management|Foundation in Entrepreneurship",
    "Arts & humanities foundation":
      "Foundation in Humanities|Foundation in History|Foundation in Languages|Foundation in Literature|Foundation in Philosophy|Foundation in International Relations|Foundation in Cultural Studies|Foundation in Communication",
    "Social sciences foundation":
      "Foundation in Social Sciences|Foundation in Psychology|Foundation in Sociology|Foundation in Law|Foundation in Political Science|Foundation in Social Work|Foundation in Human Geography|Foundation in Public Policy",
    "Creative arts foundation":
      "Foundation in Fine Arts|Foundation in Graphic Design|Foundation in Architecture|Foundation in Music|Foundation in Theatre|Foundation in Film Studies|Foundation in Fashion Design|Foundation in Visual Communication",
    "Agriculture & environment foundation":
      "Foundation in Agriculture|Foundation in Environmental Science|Foundation in Food Science|Foundation in Ecology|Foundation in Climate Science|Foundation in Animal Science|Foundation in Sustainability|Foundation in Natural Resources",
    "Language & academic English":
      "Academic English|English for University Study|Academic Writing|Research Writing Foundations|English for Science|English for Business|Critical Reading|Academic Communication",
    "Other foundation pathway":
      "Foundation Studies|Pre-university Studies|Academic Preparation|International Foundation Programme|University Preparation|Other Foundation Pathway",
  };
  [
    secondaryCourses,
    technicalCourses,
    certificateCourses,
    foundationCourses,
  ].forEach((map) =>
    Object.values(map).forEach((raw) =>
      raw.split("|").forEach((name) => courseNames.add(name)),
    ),
  );
  const shsProgrammeGroups = [
    { field: "Academic SHS programmes", items: ["General Science", "General Arts", "Business", "Visual Arts", "Home Economics", "Agricultural Science"] },
    { field: "Technical and vocational SHS programmes", items: ["Technical programmes", "Vocational programmes", "Technical and Vocational Education", "Information and Communication Technology"] },
    { field: "Other recognised SHS pathways", items: ["Other recognised SHS programme pathway"] },
  ];
  const undergraduateProgrammeGroups = [
    { field: "Computing and technology", items: ["BSc Computer Science", "BSc Information Technology", "BSc Artificial Intelligence", "BSc Cybersecurity", "BSc Data Science", "BSc Software Engineering", "BSc Information Systems", "BEng Computer Engineering"] },
    { field: "Engineering and built environment", items: ["BEng Mechanical Engineering", "BEng Civil Engineering", "BEng Electrical and Electronic Engineering", "BEng Chemical Engineering", "BEng Biomedical Engineering", "BSc Architecture", "BSc Quantity Surveying", "BSc Construction Management"] },
    { field: "Medicine and health", items: ["MBChB Medicine", "BSc Nursing", "BPharm Pharmacy", "BSc Biomedical Science", "BSc Medical Laboratory Science", "BSc Public Health", "BSc Physiotherapy", "BSc Nutrition and Dietetics"] },
    { field: "Business and economics", items: ["BSc Business Administration", "BSc Accounting and Finance", "BSc Marketing", "BSc Economics", "BSc Human Resource Management", "BSc Actuarial Science", "BSc Supply Chain Management", "BSc Business Analytics"] },
    { field: "Law, society and communication", items: ["LLB Law", "BA International Relations", "BA Political Science", "BA Psychology", "BA Journalism and Media Studies", "BA Sociology", "BA Development Studies", "BSc Social Work"] },
    { field: "Science, agriculture and environment", items: ["BSc Environmental Science", "BSc Agriculture", "BSc Biology", "BSc Chemistry", "BSc Physics", "BSc Mathematics", "BSc Statistics", "BSc Food Science"] },
    { field: "Arts, education and professional study", items: ["BA English and Literature", "BA History", "BEd Education", "BSc Early Childhood Education", "BA Graphic Design", "BFA Fine Arts", "BSc Hospitality Management", "BSc Tourism Management"] },
  ];
  const diplomaProgrammeGroups = [
    { field: "Business and professional diplomas", items: ["Diploma in Business Administration", "Diploma in Accounting", "Diploma in Marketing", "Diploma in Human Resource Management", "Diploma in Procurement and Supply Chain Management", "Diploma in Banking and Finance"] },
    { field: "Computing and engineering diplomas", items: ["Diploma in Information Technology", "Diploma in Software Development", "Diploma in Cybersecurity", "Diploma in Electrical Engineering", "Diploma in Mechanical Engineering", "Diploma in Civil Engineering"] },
    { field: "Health, education and applied diplomas", items: ["Diploma in Nursing", "Diploma in Public Health", "Diploma in Medical Laboratory Science", "Diploma in Education", "Diploma in Early Childhood Education", "Diploma in Agriculture"] },
    { field: "Higher National Diplomas", items: ["HND Accounting", "HND Marketing", "HND Purchasing and Supply", "HND Secretaryship and Management Studies", "HND Computer Science", "HND Information Technology", "HND Electrical and Electronic Engineering", "HND Mechanical Engineering", "HND Civil Engineering", "HND Hospitality Management", "HND Fashion Design", "HND Agricultural Engineering"] },
  ];
  const certificateProgrammeGroups = [
    { field: "Computing and digital skills", items: ["Certificate in Information Technology Support", "Certificate in Computer Applications", "Certificate in Web Development", "Certificate in Cybersecurity Foundations"] },
    { field: "Business and administration", items: ["Certificate in Business Administration", "Certificate in Accounting and Bookkeeping", "Certificate in Customer Service", "Certificate in Office Administration"] },
    { field: "Technical and vocational skills", items: ["Certificate in Electrical Installation", "Certificate in Welding and Fabrication", "Certificate in Automotive Servicing", "Certificate in Plumbing", "Certificate in Catering and Food Production", "Certificate in Garment Construction"] },
    { field: "Community, health and education support", items: ["Certificate in Community Health Support", "Certificate in Early Childhood Care", "Certificate in Agriculture", "Certificate in Laboratory Skills"] },
  ];
  const professionalProgrammeGroups = [
    { field: "Accounting and finance qualifications", items: ["ACCA Professional Qualification", "CIMA Professional Qualification", "Chartered Financial Analyst (CFA) Program", "Certified Public Accountant (CPA)"] },
    { field: "Technology and project qualifications", items: ["Cisco Certified Network Associate (CCNA)", "CompTIA Security+", "Certified Information Systems Security Professional (CISSP)", "Project Management Professional (PMP)"] },
    { field: "Health and teaching qualifications", items: ["Registered Nursing Qualification", "Teacher Licensure Programme", "Chartered Institute of Marketing Qualification", "Professional Engineering Registration Pathway"] },
  ];
  const postgraduateProgrammeGroups = [
    { field: "Computing and information systems", items: ["MSc Artificial Intelligence", "MSc Computer Science", "MSc Cybersecurity", "MSc Data Science", "MSc Information Systems", "MSc Software Engineering", "MSc Cloud Computing"] },
    { field: "Engineering and science", items: ["MSc Engineering", "MEng Mechanical Engineering", "MSc Civil Engineering", "MSc Electrical Engineering", "MSc Renewable Energy", "MSc Biotechnology", "MSc Environmental Science"] },
    { field: "Health and medicine", items: ["Master of Public Health", "MSc Nursing", "MSc Epidemiology", "MSc Global Health", "MSc Clinical Psychology", "MSc Biomedical Science"] },
    { field: "Business, law and social sciences", items: ["Master of Business Administration", "MSc Finance", "MSc Economics", "MA International Relations", "MA Development Studies", "LLM Law", "MA Political Science", "MSc Accounting"] },
    { field: "Education and humanities", items: ["MEd Education", "MSc Educational Leadership", "MA Education", "MA Applied Linguistics", "MA History", "MSc Agriculture"] },
  ];
  const doctoralProgrammeGroups = [
    { field: "Doctoral and research programmes", items: ["PhD Computer Science", "PhD Engineering", "PhD Economics", "PhD Education", "PhD Public Health", "PhD Nursing", "PhD Chemistry", "PhD Biology", "PhD Mathematics", "PhD Political Science", "PhD Psychology", "PhD Agriculture", "PhD Environmental Science", "Doctor of Business Administration", "Doctor of Education", "Doctor of Medicine research programme"] },
  ];
  const routeOptions = {
    "Junior High School (JHS)": [
      [
        "Senior High School (SHS)",
        "SH",
        "General and academic secondary pathways",
      ],
      [
        "Technical Education",
        "TE",
        "Applied technical and engineering pathways",
      ],
      [
        "Vocational Education",
        "VE",
        "Hands-on professional and trade pathways",
      ],
      ["Foundation", "FD", "Recognised preparatory study where available"],
      ["Career-oriented Programme", "CR", "Career and technical preparation"],
      [
        "Other eligible secondary pathway",
        "+",
        "Describe another eligible next step",
      ],
    ],
    "Senior High School (SHS)": [
      ["Certificate", "CE", "Short, career-focused study"],
      ["Diploma", "DP", "Applied and professional study"],
      ["Higher National Diploma", "HND", "Applied higher diploma study"],
      ["Foundation", "FD", "Preparation for further study"],
      ["Undergraduate", "UG", "University degree study"],
      ["Bachelor's Degree", "BA", "First university degree"],
      [
        "Technical & Vocational Education",
        "TV",
        "Practical and technical training",
      ],
    ],
    "Technical & Vocational Education": [
      ["Certificate", "CE", "Further career-focused study"],
      ["Diploma", "DP", "Applied and professional study"],
      ["Advanced Diploma", "AD", "Further technical or applied study"],
    ],
    Certificate: [
      ["Diploma", "DP", "Applied and professional study"],
      ["Advanced Diploma", "AD", "Further applied study"],
      ["Undergraduate", "UG", "Eligible university degree study"],
    ],
    Diploma: [
      ["Advanced Diploma", "AD", "Further applied study"],
      ["Higher National Diploma", "HND", "Applied higher diploma study"],
      ["Undergraduate", "UG", "University degree study"],
      ["Bachelor's Degree", "BA", "First university degree"],
    ],
    "Higher National Diploma": [
      ["Undergraduate", "UG", "Eligible university degree study"],
      ["Bachelor's Degree", "BA", "Eligible first university degree"],
    ],
    Undergraduate: [
      ["Postgraduate", "PG", "Study beyond undergraduate level"],
      ["Master's Degree", "MA", "Advanced taught or research study"],
      ["Professional Programme", "PR", "An eligible professional pathway"],
    ],
    "Bachelor's Degree": [
      ["Postgraduate", "PG", "Study beyond a bachelor's degree"],
      ["Master's Degree", "MA", "Advanced taught or research study"],
      ["Professional Programme", "PR", "An eligible professional pathway"],
    ],
    Postgraduate: [
      ["Master's Degree", "MA", "An eligible postgraduate programme"],
      ["Doctoral Degree", "DR", "Advanced original research"],
      ["PhD", "PhD", "Doctor of Philosophy research"],
      ["Research Programme", "RE", "An eligible research pathway"],
    ],
    "Master's Degree": [
      ["Doctoral Degree", "DR", "Advanced original research"],
      ["PhD", "PhD", "Doctor of Philosophy research"],
      ["Research Programme", "RE", "An eligible research pathway"],
    ],
    "Doctoral Degree": [
      ["Advanced Research", "AR", "Further specialist research"],
      ["Postdoctoral Programme", "PD", "Postdoctoral research opportunities"],
    ],
    PhD: [
      ["Advanced Research", "AR", "Further specialist research"],
      ["Postdoctoral Programme", "PD", "Postdoctoral research opportunities"],
    ],
    Other: [
      [
        "Other eligible next step",
        "+",
        "Describe the next level you want to pursue",
      ],
    ],
  };
  const stepHeadings = [
    ["CURRENT EDUCATIONAL LEVEL", "What is your current educational level?"],
    [
      "DESIRED STUDY LEVEL",
      "What level of education would you like to pursue next?",
    ],
    ["PROGRAMME / COURSE OF STUDY", "What would you like to study?"],
    ["PERSONAL INFORMATION", "Your Information Matters"],
    ["REVIEW YOUR DETAILS", "Review your enrollment details."],
    ["PAYMENT", "Enrollment Service Fee"],
    ["CONFIRMATION", "Your details are ready for the next step."],
  ];
  const journey = {
    university: null,
    step: 0,
    current: "",
    educationCountry: { value: "", other: false, query: "" },
    currentOther: "",
    desired: "",
    desiredOther: "",
    field: "",
    course: "",
    courseOther: "",
    residence: { value: "", other: false, query: "" },
    nationality: { value: "", other: false, query: "" },
    phoneCountry: null,
    personalInfoComplete: false,
    paymentRequestId: null,
    courseQuery: "",
    courseOpen: false,
  };
  const dialog = $("#enrollment-dialog");
  const discardConfirmation = $("#discard-confirmation");
  function routeForLevel() {
    if (["Lower Secondary", "Junior High School (JHS)"].includes(journey.current)) return routeOptions["Junior High School (JHS)"] || [];
    if (["Upper Secondary", "Senior High School (SHS)"].includes(journey.current)) return routeOptions["Senior High School (SHS)"] || [];
    return routeOptions[journey.current] || [];
  }
  function educationSystem() {
    return educationSystems[journey.educationCountry.value] || genericEducationSystem;
  }
  function renderCurrentLevels() {
    const system = educationSystem();
    const options = [
      { value: "Lower Secondary", label: system.lower },
      { value: "Upper Secondary", label: system.upperLabel || system.upper },
      ...currentLevels.filter((level) => !["Junior High School (JHS)", "Senior High School (SHS)"].includes(level.value)).map((level) => ({ value: level.value, label: level.value })),
    ];
    setSelectOptions($("#current-level-select"), options, journey.current, "Choose your current education level");
  }
  function esc(value) {
    return escapeHTML(value);
  }
  function setSelectOptions(root, items, selected, placeholder) {
    const values = items.map((item) =>
      typeof item === "string"
        ? { value: item, label: item }
        : { value: item.value || item.name, label: item.label || item.name },
    );
    root.innerHTML = `<option value="">${escapeHTML(placeholder)}</option>${values
      .map(
        (item) =>
          `<option value="${escapeHTML(item.value)}">${escapeHTML(item.label)}</option>`,
      )
      .join("")}`;
    root.value = selected || "";
  }
  function renderDesiredOptions() {
    const system = educationSystem();
    setSelectOptions(
      $("#desired-level-select"),
      routeForLevel().map(([name]) => name === "Senior High School (SHS)"
        ? { value: "Upper Secondary", label: system.upperLabel || system.upper }
        : name),
      journey.desired,
      "Choose your next education level",
    );
  }
  function setCurrent(value) {
    window.PATHWAY_FORM_VALIDATION.clear($("#current-level-select"));
    window.PATHWAY_FORM_VALIDATION.clear($("#current-level-other"));
    journey.current = value;
    if (value !== "Other") journey.currentOther = "";
    journey.desired = "";
    journey.desiredOther = "";
    journey.field = "";
    journey.course = "";
    journey.courseOther = "";
    journey.courseQuery = "";
    $("#course-search").value = "";
    $("#custom-programme").value = "";
    $("#custom-programme-wrap").hidden = true;
    $("#current-level-other-wrap").hidden = value !== "Other";
    renderDesiredOptions();
    $("#desired-level-other-wrap").hidden = true;
    renderCourseOptions(false);
    updateContinueState();
  }
  function setDesired(value) {
    window.PATHWAY_FORM_VALIDATION.clear($("#desired-level-select"));
    window.PATHWAY_FORM_VALIDATION.clear($("#desired-level-other"));
    journey.desired = value;
    if (!value.startsWith("Other")) journey.desiredOther = "";
    journey.field = "";
    journey.course = "";
    journey.courseOther = "";
    journey.courseQuery = "";
    $("#course-search").value = "";
    $("#custom-programme").value = "";
    $("#custom-programme-wrap").hidden = true;
    $("#desired-level-other-wrap").hidden = !value.startsWith("Other");
    renderCourseOptions(false);
    updateContinueState();
  }
  function coursesForSelection() {
    const hasInstitutionCatalogue =
      Array.isArray(journey.university?.programmes) &&
      journey.university.programmes.length > 0;
    let groups;
    if (hasInstitutionCatalogue) {
      const mapped = new Map();
      journey.university.programmes.forEach((item) => {
        if (!item || typeof item !== "object" || !item.name) return;
        const levels = Array.isArray(item.level) ? item.level : item.level ? [item.level] : [];
        if (levels.length && !levels.includes(journey.desired)) return;
        const fields = Array.isArray(item.field) ? item.field : item.field ? [item.field] : [];
        (fields.length ? fields : ["Institution catalogue"]).forEach((field) => {
          if (!mapped.has(field)) mapped.set(field, []);
          mapped.get(field).push(item.name);
        });
      });
      groups = [...mapped].map(([field, items]) => ({ field, items }));
    } else {
      let source = null;
      let curatedGroups = null;
      if (["Junior High School (JHS)", "Lower Secondary"].includes(journey.current)) {
        if (["Senior High School (SHS)", "Upper Secondary"].includes(journey.desired)) {
          const system = educationSystem();
          curatedGroups = [{ field: `${system.name || "International"} upper-secondary pathways`, items: system.streams || genericEducationSystem.streams }];
        }
        else if (journey.desired === "Technical Education" || journey.desired === "Vocational Education") source = technicalCourses;
        else if (journey.desired === "Foundation") curatedGroups = catalogueGroups("foundation");
        else if (journey.desired === "Career-oriented Programme") source = technicalCourses;
        else curatedGroups = [{ field: "Other secondary pathway", items: ["Other recognised secondary programme"] }];
      }
      else if (journey.desired === "Professional Programme") curatedGroups = professionalProgrammeGroups;
      else if (journey.desired === "Certificate") curatedGroups = catalogueGroups("certificate");
      else if (journey.desired === "Diploma" || journey.desired === "Higher National Diploma" || journey.desired === "Advanced Diploma") curatedGroups = catalogueGroups("diploma", "associate");
      else if (journey.desired === "Undergraduate" || journey.desired === "Bachelor's Degree") curatedGroups = catalogueGroups("undergraduate", "associate");
      else if (journey.desired === "Master's Degree" || journey.desired === "Postgraduate") curatedGroups = catalogueGroups("masters", "postgraduate-certificate", "postgraduate-diploma");
      else if (journey.desired === "Doctoral Degree" || journey.desired === "PhD" || journey.desired === "Research Programme" || journey.desired === "Advanced Research" || journey.desired === "Postdoctoral Programme") curatedGroups = catalogueGroups("doctoral");
      else if (journey.desired === "Foundation") curatedGroups = catalogueGroups("foundation");
      else if (journey.desired === "Career-oriented Programme") source = technicalCourses;
      else if (journey.desired === "Technical & Vocational Education" || journey.desired === "Technical Education" || journey.desired === "Vocational Education") source = technicalCourses;
      else if (journey.desired.startsWith("Other")) curatedGroups = [];
      groups = curatedGroups || (source
        ? Object.entries(source).map(([field, raw]) => ({ field, items: raw.split("|").filter(Boolean) }))
        : []);
    }
    const seen = new Set();
    groups = groups.map((group) => ({
      ...group,
      items: group.items.filter((name) => {
        const key = `${group.field}\u0000${name}`.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    })).filter((group) => group.items.length);
    return {
      groups,
      count: groups.reduce((total, group) => total + group.items.length, 0),
      institutionCatalogue: hasInstitutionCatalogue,
    };
  }
  function catalogueGroups(...levels) {
    const mapped = new Map();
    const institutionCountryCode = countries.find((item) => item.name.toLowerCase() === journey.university?.country?.toLowerCase())?.code;
    programmeCatalogue.filter((record) => record.active && (
      levels.includes(record.educationLevel) ||
      (levels.includes("masters") && ["postgraduate-certificate", "postgraduate-diploma"].includes(record.educationLevel))
    )).forEach((record) => {
      const variant = record.qualificationVariants?.find((item) => item.countries?.includes(institutionCountryCode));
      const name = variant?.name || record.officialName;
      const countryNames = (record.qualificationVariants || []).flatMap((item) => (item.countries || []).map((code) => countries.find((country) => country.code === code)?.name || code));
      catalogueSearchIndex.set(name, `${record.officialName} ${(record.alternativeNames || []).join(" ")} ${record.academicDiscipline} ${record.specialisation} ${record.qualificationType} ${countryNames.join(" ")}`.toLowerCase());
      if (!mapped.has(record.academicDiscipline)) mapped.set(record.academicDiscipline, []);
      mapped.get(record.academicDiscipline).push(name);
    });
    return [...mapped].map(([field, items]) => ({ field, items }));
  }
  function matchesProgrammeQuery(name, field, needle) {
    if (!needle) return true;
    const searchable = `${name} ${field} ${catalogueSearchIndex.get(name) || ""}`.toLowerCase();
    if (needle.length > 2) return searchable.includes(needle);
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`).test(searchable);
  }
  function renderCourseOptions(open = journey.courseOpen) {
    const root = $("#course-options"),
      result = coursesForSelection(),
      needle = journey.courseQuery.trim().toLowerCase(),
      groups = result.groups.map((group) => ({
        ...group,
      items: group.items.filter((name) => matchesProgrammeQuery(name, group.field, needle)),
      })).filter((group) => group.items.length),
      matches = groups.flatMap((group) => (needle ? group.items : group.items.slice(0, 5)).map((name) => ({ field: group.field, name }))),
      visibleGroupsMap = new Map();
    matches.slice(0, 100).forEach(({ field, name }) => {
      if (!visibleGroupsMap.has(field)) visibleGroupsMap.set(field, []);
      visibleGroupsMap.get(field).push(name);
    });
    const visibleGroups = [...visibleGroupsMap].map(([field, items]) => ({ field, items })),
      visibleCount = visibleGroups.reduce((total, group) => total + group.items.length, 0);
    const optionMarkup = !journey.desired
      ? '<p class="course-empty">Choose your desired education level to browse relevant suggestions.</p>'
      : !visibleCount
        ? '<p class="course-empty">No matching programme found. You can enter your programme manually below.</p>'
        : `${visibleGroups.map((group) => `<div class="course-option-group" role="group" aria-label="${escapeHTML(group.field)}"><p>${escapeHTML(group.field)} <span>${group.items.length} suggestions</span></p>${group.items.map((name) => `<button type="button" role="option" aria-selected="${journey.course === name && journey.field === group.field && !journey.courseOther}" class="course-option ${journey.course === name && journey.field === group.field && !journey.courseOther ? "selected" : ""}" data-course="${escapeHTML(name)}" data-field="${escapeHTML(group.field)}">${escapeHTML(name)}</button>`).join("")}</div>`).join("")}${visibleCount < matches.length || (!needle && visibleCount < result.count) ? '<p class="course-empty">Showing popular suggestions. Type to search the full catalogue.</p>' : ""}`;
    root.innerHTML = `${optionMarkup}<button type="button" role="option" aria-selected="${Boolean(journey.courseOther)}" class="course-option course-custom-option" data-custom-programme>Can't find your programme? Enter it manually.</button>`;
    journey.courseOpen = Boolean(open);
    root.hidden = !journey.courseOpen;
    $("#course-toggle").setAttribute(
      "aria-expanded",
      String(journey.courseOpen),
    );
    $("#course-toggle").setAttribute(
      "aria-label",
      journey.courseOpen ? "Hide programme options" : "Show programme options",
    );
    $("#course-search").setAttribute(
      "aria-expanded",
      String(journey.courseOpen),
    );
    $("#course-count").textContent = journey.desired
      ? `${result.count} searchable ${result.institutionCatalogue ? "institution catalogue entries" : "pathway suggestions"}. Confirm offerings with the institution before applying.`
      : "Choose an education level, then search or browse programmes.";
    updateContinueState();
  }
  function courseValid() {
    return (
      (journey.courseOther.trim().length >= 2 &&
        journey.courseOther.trim().length <= 120) ||
      (journey.course.length >= 2 && !journey.courseOther)
    );
  }
  function openEnrollment(id) {
    journey.university = universities.find((item) => item.id === id);
    if (!journey.university) return;
    Object.assign(journey, {
      step: 0,
      current: "",
      educationCountry: { value: "", other: false, query: "" },
      currentOther: "",
      desired: "",
      desiredOther: "",
      field: "",
      course: "",
      courseOther: "",
      residence: { value: "", other: false, query: "" },
      nationality: { value: "", other: false, query: "" },
      phoneCountry: null,
      personalInfoComplete: false,
      paymentRequestId: null,
      courseQuery: "",
      courseOpen: false,
    });
    $("#selected-university-name").textContent = journey.university.name;
    $("#selected-university-country").textContent = journey.university.country;
    $("#confirmation-institution").textContent =
      `${journey.university.name} | ${journey.university.country}`;
    $("#enrollment-form").reset();
    $("#custom-programme-wrap").hidden = true;
    for (const id of [
      "current-level-other-wrap",
      "desired-level-other-wrap",
      "educationCountry-other-wrap",
      "residence-other-wrap",
      "nationality-other-wrap",
    ])
      $(`#${id}`).hidden = true;
    for (const id of [
      "current-level-other",
      "desired-level-other",
      "educationCountry-other",
      "residence-other",
      "nationality-other",
      "course-search",
    ])
      $(`#${id}`).value = "";
    $("#phone-country-value").textContent = "Choose a country code";
    $("#phone-country-button").setAttribute("aria-label", "Choose phone country calling code");
    $("#phone-country-other-wrap").hidden = true;
    $("#phone-country-name").value = "";
    $("#phone-country-other").value = "";
    $("#phone-country-button").setAttribute("aria-expanded", "false");
    $("#phone-country-panel").hidden = true;
    journey.educationCountry = { value: "", other: false, query: "" };
    $("#educationCountry-value").textContent = "Choose a country";
    $("#residence-value").textContent = "Select where you currently live...";
    $("#nationality-value").textContent = "Select your nationality...";
    renderCurrentLevels();
    renderDesiredOptions();
    renderCourseOptions(false);
    renderCountryOptions("educationCountry");
    renderCountryOptions("residence");
    renderCountryOptions("nationality");
    renderRoadmap();
    dialog.showModal();
    document.body.classList.add("dialog-open");
  }
  function renderRoadmap() {
    const names = [
      "Current level",
      "Desired level",
      "Programme",
      "Personal info",
      "Review",
      "Payment",
      "Confirm",
    ];
    $("#progress-list").innerHTML = names
      .map((name, index) => {
        const state =
          index < journey.step
            ? "complete"
            : index === journey.step
              ? "current"
              : "upcoming";
        return `<li class="${state}" ${index === journey.step ? 'aria-current="step"' : ""}><button class="progress-step" type="button" data-step-target="${index}" ${index > journey.step ? "disabled" : ""} aria-label="Step ${String(index + 1).padStart(2, "0")}: ${name}, ${state}"><span class="progress-number" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span><small aria-hidden="true">${name}</small></button></li>`;
      })
      .join("");
    $$(".enrollment-step").forEach((section, index) => {
      section.hidden = index !== journey.step;
    });
    $("#enrollment-dialog").dataset.activeStep = String(journey.step);
    $("#personal-information-success").hidden = !(journey.step === 4 && journey.personalInfoComplete);
    $("#step-number").textContent = String(journey.step + 1).padStart(2, "0");
    $("#step-kicker").textContent = stepHeadings[journey.step][0];
    $("#step-title").textContent = stepHeadings[journey.step][1];
    $("#enrollment-back").hidden = journey.step === 0;
    $("#enrollment-next").hidden = false;
    $("#enrollment-next").innerHTML = journey.step === 5
      ? 'PROCEED TO PAYMENT <span aria-hidden="true">&#8594;</span>'
      : 'CONTINUE <span aria-hidden="true">&#8599;</span>';
    $("#enrollment-next").disabled = false;
    renderPaymentSummary();
    updateContinueState();
  }
  function paymentAdapterReadiness() {
    const adapter = window.PATHWAY_PAYMENT_ADAPTER || null;
    const terms = adapter?.publicTerms || {};
    const ready = Boolean(
      adapter?.configured === true &&
      typeof adapter.initializeCheckout === "function" &&
      Number.isSafeInteger(terms.checkoutAmountMinor) &&
      typeof terms.checkoutCurrency === "string" && terms.checkoutCurrency.length === 3,
    );
    return { adapter, terms, ready };
  }
  function renderPaymentSummary() {
    $("#service-fee-amount").textContent = formatMoney(
      ENROLLMENT_SERVICE_FEE.amountMinor,
      ENROLLMENT_SERVICE_FEE.currency,
    );
    $("#service-fee-currency").textContent = ENROLLMENT_SERVICE_FEE.currency;
    const { terms, ready } = paymentAdapterReadiness();
    if (ready) {
      $("#service-terms-link").hidden = !terms.termsUrl;
      if (terms.termsUrl) $("#service-terms-link").href = terms.termsUrl;
      $("#refund-policy-link").hidden = !terms.refundUrl;
      if (terms.refundUrl) $("#refund-policy-link").href = terms.refundUrl;
      $("#payment-not-configured").hidden = true;
    } else {
      $("#service-terms-link").hidden = true;
      $("#refund-policy-link").hidden = true;
    }
    if (journey.step === 5) {
      $("#payment-gateway-message").textContent = "";
      $("#payment-gateway-message").hidden = true;
    }
  }
  function showPaymentMessage(message) {
    $("#payment-not-configured").hidden = true;
    const status = $("#payment-gateway-message");
    status.textContent = message;
    status.hidden = false;
  }
  function paymentEnrollmentSnapshot() {
    return {
      institution: {
        id: journey.university?.id || "",
        name: journey.university?.name || "",
        country: journey.university?.country || "",
      },
      educationCountry: pickerValue("educationCountry"),
      currentLevel: journey.current === "Other" ? journey.currentOther.trim() : journey.current,
      desiredLevel: journey.desired.startsWith("Other") ? journey.desiredOther.trim() : journey.desired,
      fieldOfStudy: journey.field,
      programme: journey.courseOther.trim() || journey.course,
      applicant: {
        fullName: $("#applicant-name").value.trim(),
        email: $("#applicant-email").value.trim(),
        phone: {
          countryCode: journey.phoneCountry?.dial || "",
          number: $("#phone-number").value.trim(),
        },
        countryOfResidence: pickerValue("residence"),
        nationality: pickerValue("nationality"),
      },
    };
  }
  async function proceedToPayment() {
    if (!journey.personalInfoComplete || !journey.university || !$("#review-consent").checked) {
      showPaymentMessage("Return to the review step and confirm that your required enrollment details are complete.");
      return;
    }
    const { adapter, terms, ready } = paymentAdapterReadiness();
    if (!ready) {
      showPaymentMessage("Checkout is temporarily unavailable. No payment has been started.");
      return;
    }
    const nextButton = $("#enrollment-next");
    nextButton.disabled = true;
    nextButton.textContent = "CONNECTING TO PAYMENT…";
    if (!journey.paymentRequestId) {
      try { journey.paymentRequestId = localStorage.getItem("pathwayPaymentRequestId"); } catch { /* Storage is optional for checkout. */ }
      journey.paymentRequestId ||= window.crypto?.randomUUID?.() ||
        `pathway-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    try {
      const checkout = await adapter.initializeCheckout({
        enrollment: paymentEnrollmentSnapshot(),
        serviceFee: { amountMinor: ENROLLMENT_SERVICE_FEE.amountMinor, currency: ENROLLMENT_SERVICE_FEE.currency },
        total: { amountMinor: terms.checkoutAmountMinor, currency: terms.checkoutCurrency },
        idempotencyKey: journey.paymentRequestId,
      });
      let checkoutUrl;
      try {
        checkoutUrl = new URL(checkout?.checkoutUrl);
      } catch {
        throw new Error("The payment service did not return a valid checkout address.");
      }
      if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.paystack.com" || checkout?.status !== "pending" || !checkout.transactionId ||
        checkout.amountMinor !== terms.checkoutAmountMinor || checkout.currency !== terms.checkoutCurrency) {
        throw new Error("The payment service did not confirm the expected transaction details.");
      }
      try { localStorage.setItem("pathwayPaymentRequestId", journey.paymentRequestId); } catch { /* The checkout URL remains usable without storage. */ }
      window.location.assign(checkoutUrl.href);
    } catch {
      nextButton.disabled = false;
      nextButton.innerHTML = 'PROCEED TO PAYMENT <span aria-hidden="true">&#8594;</span>';
      showPaymentMessage("Secure checkout could not be confirmed. No payment was started. Please try again later.");
    }
  }
  function pickerValue(type) {
    const value = journey[type];
    if (value.other) return $(`#${type}-other`).value.trim();
    if (type === "educationCountry")
      return countries.find((country) => country.code === value.value)?.name || "";
    return value.value;
  }
  function hasEnrollmentDetails() {
    return Boolean(
      journey.current || journey.currentOther || pickerValue("educationCountry") || journey.desired || journey.desiredOther ||
      journey.course || journey.courseOther || pickerValue("residence") || pickerValue("nationality") ||
      $("#applicant-name").value.trim() || $("#applicant-email").value.trim() ||
      $("#phone-number").value.trim() || $("#qualification").value.trim(),
    );
  }
  function requestEnrollmentClose() {
    if (hasEnrollmentDetails()) discardConfirmation.showModal();
    else dialog.close();
  }
  function renderCountryOptions(type) {
    const state = journey[type],
      root = $(`#${type}-options`),
      query = state.query.trim().toLowerCase(),
      list = countries.filter((country) =>
        `${country.name} ${country.code} ${country.dial}`
          .toLowerCase()
          .includes(query),
      );
    root.innerHTML =
      list
        .map((country) => {
          const selectedValue = type === "educationCountry" ? country.code : country.name;
          return `<button type="button" role="option" aria-selected="${!state.other && state.value === selectedValue}" class="country-option" data-country-code="${escapeHTML(country.code)}"><img src="${escapeHTML(country.flag)}" alt="" width="20" height="15" loading="lazy" /><span class="country-option-name">${escapeHTML(country.name)}</span><small>${escapeHTML(country.code)}</small></button>`;
        })
        .join("") +
      `<button type="button" class="country-option country-custom-option" data-country-custom="${type}"><span>Can&#8217;t find your country? Enter it manually.</span></button>`;
    $$(".country-option[data-country-code]", root).forEach((button) =>
      button.addEventListener("click", () => {
        const country = countries.find(
          (item) => item.code === button.dataset.countryCode,
        );
        state.value = type === "educationCountry" ? country.code : country.name;
        state.other = false;
        state.query = "";
        window.PATHWAY_FORM_VALIDATION.clear($(`#${type}-trigger`));
        window.PATHWAY_FORM_VALIDATION.clear($(`#${type}-other`));
        $(`#${type}-value`).innerHTML = `<span class="country-value"><img src="${escapeHTML(country.flag)}" alt="" width="20" height="15" /><span>${escapeHTML(country.name)}</span><small>${escapeHTML(country.code)}</small></span>`;
        $(`#${type}-menu`).hidden = true;
        $(`#${type}-trigger`).setAttribute("aria-expanded", "false");
        $(`#${type}-other-wrap`).hidden = true;
        if (type === "educationCountry") {
          renderCurrentLevels();
          setCurrent("");
        }
        updateContinueState();
      }),
    );
    $(".country-custom-option", root).addEventListener("click", () => {
      state.value = "";
      state.other = true;
      state.query = "";
      window.PATHWAY_FORM_VALIDATION.clear($(`#${type}-trigger`));
      $(`#${type}-value`).textContent = "Enter manually";
      $(`#${type}-menu`).hidden = true;
      $(`#${type}-trigger`).setAttribute("aria-expanded", "false");
      $(`#${type}-other-wrap`).hidden = false;
      $(`#${type}-other`).focus();
      updateContinueState();
    });
  }
  function renderPhoneCountries(query = "") {
    const root = $("#phone-country-options"),
      needle = query.trim().toLowerCase(),
      list = countries.filter((item) => item.dial &&
        `${item.name} ${item.dial} ${item.code}`.toLowerCase().includes(needle),
      );
    root.innerHTML =
      list
        .map(
          (country) =>
            `<button type="button" role="option" aria-selected="${journey.phoneCountry?.code === country.code}" class="phone-country-option" data-country-code="${escapeHTML(country.code)}"><img src="${escapeHTML(country.flag)}" alt="" width="20" height="15" loading="lazy" /><span class="phone-country-option-name">${escapeHTML(country.name)} <small>${escapeHTML(country.code)}</small></span><b>${escapeHTML(country.dial)}</b></button>`,
        )
        .join("") +
      `<button type="button" role="option" class="phone-country-option phone-country-custom-option"><span>Can&#8217;t find your country? Enter it manually.</span></button>`;
    $$(`[data-country-code]`, root).forEach((button) =>
      button.addEventListener("click", () => {
        journey.phoneCountry = countries.find(
          (item) => item.code === button.dataset.countryCode,
        );
        window.PATHWAY_FORM_VALIDATION.clear($("#phone-country-button"));
        $("#phone-country-value").innerHTML = `<img src="${escapeHTML(journey.phoneCountry.flag)}" alt="" width="20" height="15" /> ${escapeHTML(journey.phoneCountry.dial)}`;
        $("#phone-country-button").setAttribute("aria-label", `${journey.phoneCountry.name} ${journey.phoneCountry.dial}`);
        $("#phone-country-button").setAttribute("aria-expanded", "false");
        $("#phone-country-panel").hidden = true;
        $("#phone-country-other-wrap").hidden = true;
        $("#phone-country-name").value = "";
        $("#phone-number").focus();
        updateContinueState();
      }),
    );
    $(".phone-country-custom-option", root).addEventListener("click", () => {
      journey.phoneCountry = {
        name: "",
        code: "CUSTOM",
        dial: "",
      };
      window.PATHWAY_FORM_VALIDATION.clear($("#phone-country-button"));
      $("#phone-country-button").setAttribute("aria-label", "Enter a country name and calling code");
      $("#phone-country-value").textContent = "Enter manually";
      $("#phone-country-button").setAttribute("aria-expanded", "false");
      $("#phone-country-panel").hidden = true;
      $("#phone-country-other-wrap").hidden = false;
      $("#phone-country-other").focus();
      updateContinueState();
    });
  }

  function updateContinueState() {
    const button = $("#enrollment-next");
    if (!button || journey.step === 6) return;
    const hasPicker = (type) =>
      pickerValue(type).trim().length >= 2 &&
      pickerValue(type).trim().length <= 100;
    let ok = false;
    if (journey.step === 0)
      ok = Boolean(
        pickerValue("educationCountry").length >= 2 && journey.current &&
        (journey.current !== "Other" ||
          journey.currentOther.trim().length >= 2),
      );
    else if (journey.step === 1)
      ok = Boolean(
        journey.desired &&
        (!journey.desired.startsWith("Other") ||
          journey.desiredOther.trim().length >= 2),
      );
    else if (journey.step === 2)
      ok = courseValid();
    else if (journey.step === 3)
      ok = Boolean(
        $("#applicant-name").value.trim() &&
        $("#applicant-email").checkValidity() &&
        $("#phone-number").value.trim() &&
        journey.phoneCountry?.dial &&
        (journey.phoneCountry.code !== "CUSTOM" ||
          (journey.phoneCountry.name.trim().length >= 2 && /^\+[1-9]\d{0,3}$/.test(journey.phoneCountry.dial))) &&
        hasPicker("residence") &&
        hasPicker("nationality"),
      );
    else if (journey.step === 4) ok = true;
    else ok = journey.step === 5;
    // Keep Continue available so validation can guide the student to the first
    // missing field instead of silently blocking the action.
    button.disabled = false;
    if (journey.step === 4) {
      const confirmed = $("#review-consent").checked;
      button.classList.toggle("is-confirmed", confirmed);
    }
    if (journey.step === 3 && ok) {
      const error = $("#personal-information-error");
      error.textContent = "";
      error.hidden = true;
    }
  }
  function showPersonalError(message, target) {
    const error = $("#personal-information-error");
    error.textContent = "";
    error.hidden = true;
    window.PATHWAY_FORM_VALIDATION.show(target, message);
  }
  function isPhoneNumberValid(rawNumber, selectedCountry) {
    const input = String(rawNumber || "").trim();
    if (!input || !selectedCountry?.dial) return false;
    if (selectedCountry.code === "CUSTOM") {
      const digits = input.replace(/\D/g, "");
      return digits.length >= 6 && digits.length <= 15 && /^\+[1-9]\d{0,3}$/.test(selectedCountry.dial);
    }
    if (input.startsWith("+")) return false;
    const phoneLibrary = window.libphonenumber;
    if (typeof phoneLibrary?.parsePhoneNumberFromString !== "function") {
      const digits = input.replace(/\D/g, "");
      return digits.length >= 6 && digits.length <= 15;
    }
    try {
      const parsed = phoneLibrary.parsePhoneNumberFromString(input, selectedCountry.code);
      return Boolean(
        parsed &&
        parsed.countryCallingCode === selectedCountry.dial.replace(/\D/g, "") &&
        parsed.isValid(),
      );
    } catch {
      return false;
    }
  }
  function validateStep() {
    if (journey.step === 0) {
      const country = pickerValue("educationCountry").trim();
      if (country.length < 2 || country.length > 100) {
        showPersonalError(
          "Choose or enter the country where you studied.",
          journey.educationCountry.other ? $("#educationCountry-other") : $("#educationCountry-trigger"),
        );
        return false;
      }
      if (!journey.current) {
        showPersonalError("Choose your current educational level.", $("#current-level-select"));
        return false;
      }
      if (journey.current === "Other" && journey.currentOther.trim().length < 2) {
        showPersonalError("Enter your current educational level.", $("#current-level-other"));
        return false;
      }
    }
    if (journey.step === 1) {
      if (!journey.desired) {
        showPersonalError("Choose the education level you want to pursue next.", $("#desired-level-select"));
        return false;
      }
      if (journey.desired.startsWith("Other") && journey.desiredOther.trim().length < 2) {
        showPersonalError("Enter the next study level you want to pursue.", $("#desired-level-other"));
        return false;
      }
    }
    if (journey.step === 2) {
      if (!courseValid()) {
        const manualCourse = !$("#custom-programme-wrap").hidden;
        const target = manualCourse ? $("#custom-programme") : $("#course-search");
        if (!manualCourse) renderCourseOptions(true);
        showPersonalError("Choose a programme or enter a programme name.", target);
        return false;
      }
    }
    if (journey.step === 3) {
      const fullName = $("#applicant-name"),
        email = $("#applicant-email"),
        phone = $("#phone-number");
      if (!fullName.value.trim()) {
        showPersonalError("Enter your full legal name.", fullName);
        return false;
      }
      if (!email.value.trim()) {
        showPersonalError("Enter your email address.", email);
        return false;
      }
      if (!email.checkValidity()) {
        showPersonalError("Enter a valid email address.", email);
        return false;
      }
      if (!journey.phoneCountry) {
        showPersonalError("Choose your phone country and calling code.", $("#phone-country-button"));
        return false;
      }
      if (journey.phoneCountry.code === "CUSTOM") {
        if (journey.phoneCountry.name.trim().length < 2) {
          showPersonalError("Enter the country or territory for your custom calling code.", $("#phone-country-name"));
          return false;
        }
        if (!/^\+[1-9]\d{0,3}$/.test(journey.phoneCountry.dial)) {
          showPersonalError("Enter a valid international calling code, such as +233.", $("#phone-country-other"));
          return false;
        }
      } else if (!journey.phoneCountry.dial) {
        showPersonalError("Choose your phone country and calling code.", $("#phone-country-button"));
        return false;
      }
      if (!phone.value.trim()) {
        showPersonalError("Enter your active mobile phone number.", phone);
        return false;
      }
      if (!isPhoneNumberValid(phone.value, journey.phoneCountry)) {
        const countryName = journey.phoneCountry.name || "selected country";
        showPersonalError(`Enter a valid mobile phone number for ${countryName}, without including the selected country code.`, phone);
        return false;
      }
      for (const type of ["residence", "nationality"]) {
        const value = pickerValue(type).trim();
        if (value.length < 2 || value.length > 100) {
          showPersonalError(
            type === "residence"
              ? "Choose or enter your country of residence."
              : "Choose or enter your nationality.",
            journey[type].other ? $(`#${type}-other`) : $(`#${type}-trigger`),
          );
          return false;
        }
      }
      $("#personal-information-error").textContent = "";
      $("#personal-information-error").hidden = true;
    }
    if (journey.step === 4 && !$("#review-consent").checked) {
      showPersonalError("Confirm that you have reviewed these details.", $("#review-consent"));
      return false;
    }
    return true;
  }
  function populateReview() {
    const current =
        journey.current === "Other"
          ? journey.currentOther.trim()
          : $("#current-level-select").selectedOptions[0]?.textContent || journey.current,
      desired = journey.desired.startsWith("Other")
        ? journey.desiredOther.trim()
        : $("#desired-level-select").selectedOptions[0]?.textContent || journey.desired,
      field = journey.field || (journey.courseOther ? "Other / custom programme" : ""),
      course = journey.courseOther.trim() || journey.course,
      rows = [
        ["Selected institution", journey.university.name],
        ["Country", journey.university.country],
        ["Country of education", pickerValue("educationCountry")],
        ["Current educational level", current],
        ["Desired study level", desired],
        ["Field of study", field],
        ["Course or programme", course],
        ["Full name", $("#applicant-name").value.trim()],
        ["Email address", $("#applicant-email").value.trim()],
        ["Country calling code", journey.phoneCountry?.dial || ""],
        ["Mobile phone number", $("#phone-number").value.trim()],
        ["Country of residence", pickerValue("residence")],
        ["Nationality", pickerValue("nationality")],
        [
          "Other educational qualification",
          $("#qualification").value.trim() || "Not provided",
        ],
      ];
    $("#review-list").innerHTML = rows
      .map(
        ([label, value]) =>
          `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`,
      )
      .join("");
  }
  function setupEvents() {
    const enrollmentForm = $("#enrollment-form");
    enrollmentForm.addEventListener("submit", (event) => {
      event.preventDefault();
      $("#enrollment-next").click();
    });
    for (const eventName of ["input", "change"]) {
      enrollmentForm.addEventListener(eventName, (event) => {
        if (event.target.matches("input, select, button")) {
          window.PATHWAY_FORM_VALIDATION.clear(event.target);
        }
      });
    }
    document.addEventListener("pathway-payment-configured", renderPaymentSummary, { once: true });
    document.addEventListener("click", (event) => {
      const card = event.target.closest("[data-enroll-university]");
      if (card) openEnrollment(card.dataset.enrollUniversity);
    });
    $("#progress-list").addEventListener("click", (event) => {
      const marker = event.target.closest("[data-step-target]");
      if (!marker) return;
      const target = Number(marker.dataset.stepTarget);
      if (target >= journey.step) return;
      journey.step = target;
      if (target === 4) populateReview();
      renderRoadmap();
    });
    $("#current-level-select").addEventListener("change", (event) =>
      setCurrent(event.target.value),
    );
    $("#desired-level-select").addEventListener("change", (event) =>
      setDesired(event.target.value),
    );
    $("#current-level-other").addEventListener("input", (event) => {
      journey.currentOther = event.target.value;
      updateContinueState();
    });
    $("#desired-level-other").addEventListener("input", (event) => {
      journey.desiredOther = event.target.value;
      updateContinueState();
    });
    $("#course-search").addEventListener("input", (event) => {
      const typedCourse = event.target.value.trim();
      journey.courseQuery = typedCourse;
      if (
        journey.course &&
        journey.course.toLowerCase() !== typedCourse.toLowerCase()
      ) {
        journey.course = "";
        journey.field = "";
      }
      journey.courseOther = "";
      $("#custom-programme-wrap").hidden = true;
      $("#custom-programme").value = "";
      renderCourseOptions(true);
    });
    $("#course-toggle").addEventListener("click", () =>
      renderCourseOptions(!journey.courseOpen),
    );
    $("#course-options").addEventListener("click", (event) => {
      if (event.target.closest("[data-custom-programme]")) {
        window.PATHWAY_FORM_VALIDATION.clear($("#course-search"));
        journey.course = "";
        journey.field = "Other / custom programme";
        journey.courseOther = "";
        $("#course-search").value = "";
        $("#custom-programme-wrap").hidden = false;
        renderCourseOptions(false);
        $("#custom-programme").focus();
        updateContinueState();
        return;
      }
      const item = event.target.closest("[data-course]");
      if (!item) return;
      journey.course = item.dataset.course;
      window.PATHWAY_FORM_VALIDATION.clear($("#course-search"));
      window.PATHWAY_FORM_VALIDATION.clear($("#custom-programme"));
      journey.field = item.dataset.field;
      journey.courseOther = "";
      $("#custom-programme-wrap").hidden = true;
      $("#custom-programme").value = "";
      journey.courseQuery = "";
      $("#course-search").value = item.dataset.course;
      renderCourseOptions(false);
      updateContinueState();
    });
    $("#custom-programme").addEventListener("input", (event) => {
      journey.courseOther = event.target.value;
      journey.field = "Other / custom programme";
      updateContinueState();
    });
    for (const type of ["educationCountry", "residence", "nationality"]) {
      $(`#${type}-trigger`).addEventListener("click", () => {
        const menu = $(`#${type}-menu`),
          open = menu.hidden;
        menu.hidden = !open;
        $(`#${type}-trigger`).setAttribute("aria-expanded", String(open));
        if (open) {
          $(`#${type}-search`).value = "";
          journey[type].query = "";
          renderCountryOptions(type);
          $(`#${type}-search`).focus();
        }
      });
      $(`#${type}-search`).addEventListener("input", (event) => {
        journey[type].query = event.target.value;
        renderCountryOptions(type);
      });
      $(`#${type}-other`).addEventListener("input", (event) => {
        journey[type].value = event.target.value;
        updateContinueState();
      });
    }
    $("#phone-country-button").addEventListener("click", () => {
      const panel = $("#phone-country-panel"),
        open = panel.hidden;
      panel.hidden = !open;
      $("#phone-country-button").setAttribute("aria-expanded", String(open));
      if (open) {
        $("#phone-country-search").value = "";
        renderPhoneCountries();
        $("#phone-country-search").focus();
      }
    });
    $("#phone-country-search").addEventListener("input", (event) =>
      renderPhoneCountries(event.target.value),
    );
    ["#applicant-name", "#applicant-email", "#phone-number"].forEach(
      (selector) => $(selector).addEventListener("input", updateContinueState),
    );
    $("#phone-number").addEventListener("input", () =>
      $("#phone-number").setCustomValidity(""),
    );
    $("#phone-country-other").addEventListener("input", (event) => {
      const dial = event.target.value
        .replace(/[^+\d]/g, "")
        .replace(/(?!^)\+/g, "");
      journey.phoneCountry = {
        name: $("#phone-country-name").value.trim(),
        code: "CUSTOM",
        dial,
      };
      $("#phone-country-value").textContent = dial || "Enter calling code";
      updateContinueState();
    });
    $("#phone-country-name").addEventListener("input", (event) => {
      if (!journey.phoneCountry || journey.phoneCountry.code !== "CUSTOM") return;
      journey.phoneCountry.name = event.target.value.trim();
      updateContinueState();
    });
    $("#contact-consent").addEventListener("change", updateContinueState);
    $("#review-consent").addEventListener("change", updateContinueState);
    $("#enrollment-next").addEventListener("click", async () => {
      if (journey.step === 6) {
        dialog.close();
        return;
      }
      if (journey.step === 5) {
        await proceedToPayment();
        return;
      }
      if (journey.step === 4 && !$("#review-consent").checked) {
        $("#review-consent").checked = true;
        $("#review-consent").dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (!validateStep()) return;
      if (journey.step === 3) journey.personalInfoComplete = true;
      journey.step += 1;
      if (journey.step === 4) populateReview();
      renderRoadmap();
    });
    $("#enrollment-back").addEventListener("click", () => {
      if (journey.step > 0) {
        if (journey.step === 4) journey.personalInfoComplete = false;
        journey.step -= 1;
        renderRoadmap();
      }
    });
    $$("[data-close-enrollment]").forEach((button) =>
      button.addEventListener("click", requestEnrollmentClose),
    );
    dialog.addEventListener("cancel", (event) => {
      if (!hasEnrollmentDetails()) return;
      event.preventDefault();
      discardConfirmation.showModal();
    });
    $("#keep-enrolling").addEventListener("click", () => discardConfirmation.close());
    $("#discard-enrollment").addEventListener("click", () => {
      discardConfirmation.close();
      dialog.close();
    });
    dialog.addEventListener("close", () =>
      document.body.classList.remove("dialog-open"),
    );
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".country-picker"))
        for (const type of ["educationCountry", "residence", "nationality"]) {
          $(`#${type}-menu`).hidden = true;
          $(`#${type}-trigger`).setAttribute("aria-expanded", "false");
        }
      if (!event.target.closest(".phone-field")) {
        $("#phone-country-panel").hidden = true;
        $("#phone-country-button").setAttribute("aria-expanded", "false");
      }
      if (!event.target.closest(".course-search-control,.course-options")) {
        journey.courseOpen = false;
        $("#course-options").hidden = true;
        $("#course-toggle").setAttribute("aria-expanded", "false");
        $("#course-search").setAttribute("aria-expanded", "false");
      }
    });
    const menu = $("#menu-toggle"),
      nav = $("#site-nav");
    menu.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute(
        "aria-label",
        open ? "Close navigation" : "Open navigation",
      );
    });
    $$("a", nav).forEach((link) =>
      link.addEventListener("click", () => {
        nav.classList.remove("open");
        menu.setAttribute("aria-expanded", "false");
        menu.setAttribute("aria-label", "Open navigation");
      }),
    );
  }
  function countryFlag(countryName) {
    const country = window.PATHWAY_COUNTRIES?.find(
      (item) => item.name.toLowerCase() === String(countryName).toLowerCase(),
    );
    return country?.flag || "";
  }
  function renderUniversityCard(university) {
    const flag = countryFlag(university.country);
    const admissions = university.admissions || {};
    const isValidDeadline = (value) => {
      if (typeof value !== "string" || !/^2027-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    const isOfficialDeadline = admissions.deadlineStatus === "verified" && Boolean(admissions.deadlineSource) && isValidDeadline(admissions.deadline);
    const isProjectedDeadline = admissions.planningDeadlineStatus === "projected" && isValidDeadline(admissions.planningDeadline);
    const deadlineValue = isOfficialDeadline ? admissions.deadline : isProjectedDeadline ? admissions.planningDeadline : null;
    const deadlineText = deadlineValue
      ? new Date(`${deadlineValue}T00:00:00Z`).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })
      : "";
    const allocation = Number.isInteger(admissions.allocatedPlaces) ? admissions.allocatedPlaces : admissions.occupiedPlaces;
    const hasCapacity = Number.isInteger(admissions.totalCapacity) && admissions.totalCapacity > 0 && Number.isInteger(allocation) && allocation >= 0 && allocation <= admissions.totalCapacity && (admissions.availabilityStatus === "illustrative" || (admissions.availabilityStatus === "verified" && Boolean(admissions.availabilitySource)));
    const capacity = hasCapacity ? admissions.totalCapacity : null;
    const occupied = hasCapacity ? allocation : null;
    const remaining = hasCapacity ? capacity - allocation : null;
    const allocatedPercent = hasCapacity ? (occupied / capacity) * 100 : null;
    const remainingPercent = hasCapacity ? (remaining / capacity) * 100 : null;
    const capacityMarkup = hasCapacity
      ? `<div class="admissions-capacity"><dl class="capacity-values"><div><dt>TOTAL AVAILABLE PLACES</dt><dd>${capacity.toLocaleString()}</dd></div><div><dt>PLACES ALLOCATED</dt><dd>${occupied.toLocaleString()}</dd></div><div class="capacity-remaining"><dt>PLACES REMAINING</dt><dd>${remaining.toLocaleString()}</dd></div></dl></div>`
      : "";
    const capacityProgressMarkup = hasCapacity
      ? `<div class="capacity-progress"><p class="capacity-percent">${allocatedPercent.toFixed(1)}% allocated <span aria-hidden="true">&#183;</span> ${remainingPercent.toFixed(1)}% remaining</p><div class="capacity-track" role="img" aria-label="${allocatedPercent.toFixed(1)} percent allocated and ${remainingPercent.toFixed(1)} percent remaining"><span style="--allocated:${allocatedPercent.toFixed(1)}%"></span></div></div>`
      : "";
    const deadlineSource = isOfficialDeadline
      ? `<a class="deadline-source" href="${escapeHTML(admissions.deadlineSource)}" target="_blank" rel="noopener noreferrer">Official source</a>`
      : "";
    return `<article class="university-card" data-institution-id="${escapeHTML(university.id)}"><div class="university-image"><img src="${escapeHTML(university.image)}" alt="" loading="lazy"><span class="institution-listed"><i aria-hidden="true"></i><span>LISTED</span></span></div><div class="university-content"><span class="country-tag">${flag ? `<span class="country-flag" aria-hidden="true"><img src="${escapeHTML(flag)}" alt="" width="20" height="15" loading="lazy"></span>` : ""}${escapeHTML(university.country)}</span><h3><a href="institution.html?id=${encodeURIComponent(university.id)}">${escapeHTML(university.name)}</a></h3><p class="institution-summary">Institution listing &#183; ${escapeHTML(university.country)}</p><section class="admissions-summary" aria-label="Admissions information"><div class="deadline-heading"><span>Deadline:</span>${deadlineText ? `<time class="deadline-date" datetime="${escapeHTML(deadlineValue)}">${escapeHTML(deadlineText)}</time>` : ""}</div>${deadlineSource}${capacityMarkup}</section><div class="card-footer"><button class="card-enroll" type="button" data-enroll-university="${escapeHTML(university.id)}" aria-label="Begin enrollment with ${escapeHTML(university.name)}">BEGIN ENROLLMENT <span aria-hidden="true">&#8599;</span></button>${capacityProgressMarkup}</div></div></article>`;
  }
  function renderUniversities() {
    $("#university-total").textContent = String(universities.length);
    $("#directory-count").textContent = String(universities.length);
    $("#university-grid").innerHTML = universities
      .map(renderUniversityCard)
      .join("");
  }
  function boot() {
    renderUniversities();
    setupEvents();
    const paymentReference = new URLSearchParams(location.search).get("payment_reference");
    if (paymentReference) {
      const banner = document.createElement("p");
      banner.setAttribute("role", "status");
      banner.style.cssText = "position:relative;z-index:10;margin:0;padding:12px 5vw;background:#edf4fb;color:#102b50;text-align:center";
      banner.textContent = "Checking your payment status with Pathway Atlas…";
      document.body.prepend(banner);
      fetch(`/api/payments/status?reference=${encodeURIComponent(paymentReference)}`, { credentials: "same-origin", cache: "no-store" })
        .then((response) => response.json())
        .then((payment) => {
          banner.textContent = payment.status === "success"
            ? "Payment verified by Pathway Atlas. Your payment receipt will be sent to the email address provided."
            : payment.status === "pending"
              ? "Payment is still pending. Pathway Atlas has not marked this service fee as paid. You can return to this page later to check again."
              : "Pathway Atlas could not verify a successful payment. No paid service has been activated.";
          if (payment.status === "success" || ["failed", "abandoned", "unknown"].includes(payment.status)) localStorage.removeItem("pathwayPaymentRequestId");
        })
        .catch(() => { banner.textContent = "Payment status could not be checked. Return to this page later to check again."; });
      history.replaceState({}, "", location.pathname + location.hash);
    }
    if (programmeCatalogue.length < 500)
      console.error(
        "The distinct programme catalogue must contain at least 500 records.",
        programmeCatalogue.length,
      );
    document.documentElement.dataset.courseCount = String(programmeCatalogue.length);
    document.documentElement.dataset.universityCount = String(
      universities.length,
    );
    const pendingEnrollment = new URLSearchParams(location.search).get("enroll");
    if (pendingEnrollment) openEnrollment(pendingEnrollment);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();

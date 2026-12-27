(() => {
  "use strict";

  // Discipline names are real academic subject areas grouped under broad ISCED-F 2013 headings.
  // Qualification forms are discovery variants, not claims that a particular institution offers them.
  const disciplines = [
    { code: "061", field: "Computing and information technology", names: [
      "Computer Science", "Software Engineering", "Artificial Intelligence", "Machine Learning", "Data Science", "Cybersecurity", "Information Technology", "Information Systems", "Computer Engineering", "Robotics", "Cloud Computing", "Network Engineering", "Human-Computer Interaction", "Game Development", "Bioinformatics", "Computational Science", "Computer Vision", "Natural Language Processing", "Database Systems", "Digital Forensics", "Internet of Things", "Mobile Computing", "Web Technologies", "Information Security", "Health Informatics", "Geographic Information Systems", "Business Information Systems", "Digital Transformation", "High-Performance Computing", "Quantum Computing",
    ] },
    { code: "071", field: "Engineering and engineering trades", names: [
      "Aerospace Engineering", "Biomedical Engineering", "Chemical Engineering", "Civil Engineering", "Mechanical Engineering", "Electrical Engineering", "Electronic Engineering", "Petroleum Engineering", "Renewable Energy Engineering", "Environmental Engineering", "Industrial Engineering", "Mechatronics Engineering", "Materials Engineering", "Automotive Engineering", "Nuclear Engineering", "Agricultural Engineering", "Structural Engineering", "Telecommunications Engineering", "Mining Engineering", "Geological Engineering", "Marine Engineering", "Robotics Engineering", "Manufacturing Engineering", "Systems Engineering", "Fire Safety Engineering", "Railway Engineering", "Process Engineering", "Polymer Engineering", "Audio Engineering", "Energy Systems Engineering",
    ] },
    { code: "091", field: "Health and welfare", names: [
      "Medicine", "Nursing", "Pharmacy", "Dentistry", "Public Health", "Biomedical Science", "Medical Laboratory Science", "Physiotherapy", "Occupational Therapy", "Radiography", "Nutrition and Dietetics", "Veterinary Medicine", "Midwifery", "Speech and Language Therapy", "Epidemiology", "Health Administration", "Clinical Psychology", "Optometry", "Medical Imaging", "Anatomy", "Physiology", "Pharmacology", "Global Health", "Health Policy", "Rehabilitation Science", "Community Health", "Medical Biotechnology", "Dental Technology", "Audiology", "Emergency Medical Care",
    ] },
    { code: "041", field: "Business, administration and law", names: [
      "Business Administration", "Accounting", "Finance", "Economics", "International Business", "Marketing", "Human Resource Management", "Entrepreneurship", "Supply Chain Management", "Logistics", "Banking", "Actuarial Science", "Business Analytics", "Management Information Systems", "Operations Management", "Project Management", "Insurance and Risk Management", "Public Administration", "Taxation", "International Trade", "Investment Management", "Real Estate Management", "Procurement", "Organizational Leadership", "Labour Relations", "Financial Technology", "Development Economics", "Commercial Law", "International Law", "Criminology",
    ] },
    { code: "031", field: "Social sciences, journalism and information", names: [
      "International Relations", "Political Science", "International Development", "Public Policy", "Security Studies", "Human Rights", "Diplomacy", "Sociology", "Psychology", "Journalism", "Communication Studies", "Media Studies", "History", "Philosophy", "Linguistics", "Literature", "Anthropology", "Geography", "Archaeology", "Religious Studies", "Cultural Studies", "Social Work", "Peace and Conflict Studies", "Urban Studies", "Demography", "Social Research", "Library and Information Science", "Broadcast Journalism", "Public Relations", "Gender Studies",
    ] },
    { code: "011", field: "Education", names: [
      "Education", "Early Childhood Education", "Primary Education", "Secondary Education", "Special Education", "Educational Psychology", "Curriculum Studies", "Educational Technology", "Higher Education", "Science Education", "Mathematics Education", "Teacher Education", "Literacy Education", "Education Policy", "Technical and Vocational Education", "Educational Leadership", "Language Education", "Inclusive Education", "Adult Education", "Learning Sciences",
    ] },
    { code: "021", field: "Arts and humanities", names: [
      "Fine Arts", "Graphic Design", "Industrial Design", "Fashion Design", "Animation", "Film Production", "Photography", "Music Technology", "Theatre Arts", "Game Design", "Digital Media", "Visual Communication", "Interior Architecture", "Creative Writing", "Translation Studies", "Music Performance", "Dance", "Art History", "Product Design", "Textile Design", "Publishing", "Screenwriting", "Sound Design", "Museum Studies", "Classical Studies", "Modern Languages", "Comparative Literature", "Illustration", "Ceramics", "Fashion Merchandising",
    ] },
    { code: "081", field: "Agriculture, forestry, fisheries and veterinary", names: [
      "Agriculture", "Agricultural Economics", "Animal Science", "Crop Science", "Forestry", "Fisheries Science", "Horticulture", "Soil Science", "Agribusiness", "Plant Biotechnology", "Food Science", "Food Technology", "Aquaculture", "Wildlife Conservation", "Range Management", "Agricultural Extension", "Plant Pathology", "Entomology", "Dairy Science", "Poultry Science", "Viticulture", "Agricultural Marketing", "Irrigation Science", "Seed Science", "Agroecology", "Food Security", "Veterinary Nursing", "Animal Nutrition", "Rangeland Ecology", "Forest Management",
    ] },
    { code: "052", field: "Natural sciences, mathematics and statistics", names: [
      "Environmental Science", "Marine Biology", "Biotechnology", "Microbiology", "Biochemistry", "Genetics", "Physics", "Chemistry", "Mathematics", "Statistics", "Geology", "Climate Science", "Oceanography", "Astronomy", "Ecology", "Molecular Biology", "Applied Mathematics", "Materials Science", "Forensic Science", "Meteorology", "Geophysics", "Zoology", "Botany", "Neuroscience", "Cell Biology", "Immunology", "Paleontology", "Theoretical Physics", "Analytical Chemistry", "Conservation Biology",
    ] },
    { code: "073", field: "Architecture and construction", names: [
      "Architecture", "Urban Planning", "Landscape Architecture", "Construction Management", "Quantity Surveying", "Building Technology", "Land Surveying", "Transport Planning", "Interior Design", "Property Development", "Facilities Management", "Housing Studies", "Construction Economics", "Building Services Engineering", "Urban Design", "Geospatial Surveying", "Sustainable Construction", "Real Estate", "Infrastructure Planning", "Heritage Conservation",
    ] },
    { code: "101", field: "Services and hospitality", names: [
      "Hospitality Management", "Tourism Management", "Hotel Management", "Culinary Arts", "Aviation Management", "Maritime Studies", "Sports Science", "Sports Management", "Event Management", "Travel Operations", "Air Transport Management", "Recreation Management", "Food Service Management", "International Tourism", "Leisure Studies", "Port Management", "Rail Transport Management", "Public Safety", "Occupational Safety", "Emergency Management",
    ] },
  ];

  // Additional recognised programme families keep the catalogue broad across
  // disciplines while retaining one structured source for every pathway.
  const expandedDisciplines = [
    ["061", "Artificial intelligence and data disciplines", "Applied Artificial Intelligence|AI Ethics and Governance|Machine Learning Engineering|Statistical Learning|Data Engineering|Big Data Systems|Business Intelligence|Predictive Analytics|Computational Linguistics|Autonomous Systems"],
    ["061", "Software and digital systems", "Distributed Systems|Enterprise Software Architecture|DevOps Engineering|Mobile Application Development|Full-Stack Development|Software Quality Engineering|Embedded Software|Computer Graphics|Digital Product Engineering|Open Source Software Studies"],
    ["061", "Cybersecurity and networks", "Cybersecurity Engineering|Network Security|Digital Identity Management|Security Operations|Cryptography|Cloud Security|Telecommunications Networks|Wireless Communications|Network Operations|Privacy Engineering"],
    ["071", "Civil and infrastructure engineering", "Bridge Engineering|Geotechnical Engineering|Water Resources Engineering|Coastal Engineering|Transportation Engineering|Construction Engineering|Highway Engineering|Earthquake Engineering|Infrastructure Asset Management|Sanitary Engineering"],
    ["071", "Mechanical and manufacturing engineering", "Mechatronic Systems|Industrial Automation|Manufacturing Systems|Thermal Engineering|Fluid Mechanics Engineering|Machine Design|Additive Manufacturing|Welding Engineering|Maintenance Engineering|Tribology"],
    ["071", "Electrical and electronic engineering", "Power Systems Engineering|Control Systems Engineering|Microelectronics|Semiconductor Engineering|Renewable Power Systems|Instrumentation Engineering|Signal Processing|Optoelectronics|Smart Grid Engineering|Electrical Machines"],
    ["071", "Aerospace and transport engineering", "Aeronautical Engineering|Astronautical Engineering|Aircraft Maintenance Engineering|Avionics|Air Traffic Systems|Automotive Systems Engineering|Electric Vehicle Engineering|Railway Systems Engineering|Transport Systems Engineering|Vehicle Dynamics"],
    ["071", "Energy and resources engineering", "Geothermal Engineering|Solar Energy Engineering|Wind Energy Engineering|Energy Storage Engineering|Hydrogen Energy Systems|Nuclear Energy Engineering|Oil and Gas Engineering|Mineral Processing Engineering|Petrochemical Engineering|Carbon Capture Engineering"],
    ["091", "Clinical and medical sciences", "Anesthesiology|Cardiology|Dermatology|Emergency Medicine|Family Medicine|Internal Medicine|Neurology|Oncology|Paediatrics|Surgery"],
    ["091", "Allied health and rehabilitation", "Clinical Nutrition|Medical Imaging Technology|Radiation Therapy|Respiratory Therapy|Prosthetics and Orthotics|Chiropractic Studies|Podiatry|Paramedicine|Rehabilitation Counselling|Health Laboratory Technology"],
    ["091", "Pharmaceutical and dental sciences", "Clinical Pharmacy|Pharmaceutical Chemistry|Pharmaceutical Technology|Pharmacognosy|Dental Surgery|Oral Health Sciences|Orthodontics|Periodontology|Prosthodontics|Dental Public Health"],
    ["091", "Population and health systems", "Health Economics|Health Services Research|Health Data Analytics|Infection Prevention and Control|Maternal and Child Health|Occupational Health|Health Promotion|Health Systems Management|Tropical Medicine|Global Mental Health"],
    ["051", "Biological sciences", "Evolutionary Biology|Marine Biotechnology|Plant Genetics|Developmental Biology|Structural Biology|Systems Biology|Synthetic Biology|Virology|Parasitology|Reproductive Biology"],
    ["053", "Chemical sciences", "Physical Chemistry|Organic Chemistry|Inorganic Chemistry|Polymer Chemistry|Environmental Chemistry|Computational Chemistry|Medicinal Chemistry|Electrochemistry|Chemical Biology|Industrial Chemistry"],
    ["053", "Physical sciences and astronomy", "Applied Physics|Astrophysics|Condensed Matter Physics|Particle Physics|Medical Physics|Nuclear Physics|Photonics|Space Science|Planetary Science|Quantum Information Science"],
    ["054", "Mathematical sciences", "Actuarial Mathematics|Mathematical Modelling|Operations Research|Mathematical Finance|Numerical Analysis|Combinatorics|Cryptographic Mathematics|Computational Statistics|Biostatistics|Data Statistics"],
    ["052", "Climate and environmental studies", "Climate Adaptation|Climate Policy|Environmental Management|Environmental Toxicology|Conservation Science|Natural Resource Management|Water Science|Atmospheric Science|Climate Risk Analysis|Environmental Impact Assessment"],
    ["081", "Agriculture and food systems", "Agricultural Biotechnology|Agricultural Machinery|Precision Agriculture|Plant Breeding|Crop Protection|Postharvest Technology|Food Engineering|Food Microbiology|Food Nutrition|Sustainable Food Systems"],
    ["081", "Animal and veterinary sciences", "Animal Behaviour|Animal Genetics|Animal Health|Equine Science|Veterinary Pathology|Veterinary Public Health|Veterinary Surgery|Wildlife Veterinary Medicine|Livestock Production|Animal Welfare Science"],
    ["041", "Management and organisational studies", "Strategic Management|International Management|Operations and Supply Chain Analytics|Human Capital Management|Corporate Governance|Leadership Studies|Quality Management|Change Management|Management Consulting|Small Business Management"],
    ["041", "Accounting and financial studies", "Auditing|Forensic Accounting|Corporate Finance|Financial Economics|Financial Planning|Quantitative Finance|Treasury Management|Credit Risk Management|Insurance Actuarial Studies|Sustainable Finance"],
    ["041", "Marketing and commerce", "Consumer Behaviour|Brand Management|Marketing Analytics|E-commerce Management|Retail Management|International Marketing|Advertising|Digital Commerce|Sales Management|Customer Experience Management"],
    ["031", "Law and justice", "Constitutional Law|Criminal Law|Environmental Law|Family Law|Intellectual Property Law|Tax Law|Humanitarian Law|Legal Technology|International Trade Law|Justice Studies"],
    ["031", "Government and international studies", "Comparative Politics|Public Diplomacy|International Security|Governance and Development|Election Studies|Foreign Policy|Peacebuilding|Migration Studies|Regional Studies|Intelligence Studies"],
    ["031", "Psychology and behavioural sciences", "Cognitive Psychology|Developmental Psychology|Forensic Psychology|Industrial and Organisational Psychology|Neuropsychology|School Psychology|Behavioural Economics|Counselling Psychology|Social Psychology|Human Factors Psychology"],
    ["031", "Social and community studies", "Community Development|Social Policy|Social Anthropology|Criminal Justice|Disability Studies|Family Studies|Labour Studies|Migration and Refugee Studies|Rural Development|Youth Studies"],
    ["011", "Teaching and learning studies", "Early Years Pedagogy|Primary Teacher Education|Secondary Teacher Education|Educational Assessment|Education Leadership and Management|Language Teaching|Mathematics Teaching|Science Teaching|Special Needs Education|Vocational Pedagogy"],
    ["023", "Language and communication studies", "Applied Linguistics|English Language Studies|English Literature|French Studies|German Studies|Japanese Studies|Language Technology|Sign Language Studies|Spanish Studies|Translation and Interpreting"],
    ["022", "Humanities and heritage studies", "Ancient History|African History|Art History and Curatorship|Classical Archaeology|Digital Humanities|Ethics|Heritage Studies|Museum and Gallery Studies|Philosophy of Science|Religious Education"],
    ["021", "Creative media and production", "Documentary Film|Film and Television Studies|Game Art|Game Programming|Motion Graphics|Music Composition|Music Production|Performing Arts Production|Television Production|Visual Effects"],
    ["021", "Design and built environments", "Architectural Technology|Building Conservation|Digital Design|Exhibition Design|Fashion Communication|Furniture Design|Interaction Design|Lighting Design|Service Design|Sustainable Architecture"],
    ["073", "Architecture and urban development", "Architectural Engineering|City Planning|Housing and Urbanism|Regional Planning|Urban Analytics|Urban Regeneration|Urban Transportation Planning|Landscape Planning|Heritage Architecture|Smart Cities"],
    ["081", "Forestry, fisheries and marine studies", "Forest Ecology|Forest Products Technology|Marine Conservation|Marine Fisheries|Marine Resource Management|Aquatic Ecology|Fisheries Management|Forest Hydrology|Ocean Resources|Wildlife Management"],
    ["101", "Hospitality and tourism studies", "Destination Management|Ecotourism|Food and Beverage Management|Hotel Operations|Resort Management|Tourism Economics|Tourism Marketing|Travel and Aviation Services|Event Production|Sustainable Tourism"],
    ["101", "Sport and recreation studies", "Exercise Physiology|Exercise Rehabilitation|Sport Coaching|Sport Development|Sport Event Management|Sport Nutrition|Sport Psychology|Sport Technology|Strength and Conditioning|Recreation and Leisure Studies"],
    ["101", "Maritime and logistics studies", "Maritime Business|Marine Transportation|Naval Architecture|Port and Shipping Management|Shipping Logistics|Supply Chain Analytics|Transport Economics|Customs and Trade Compliance|Logistics Engineering|Aviation Operations"],
    ["052", "Earth and geospatial sciences", "Applied Geophysics|Cartography|Earth System Science|Geochemistry|Geographic Information Science|Hydrogeology|Natural Hazards|Remote Sensing|Seismology|Surveying and Geomatics"],
    ["032", "Journalism and information services", "Digital Journalism|Information Management|Library Technology|News Media Studies|Online Journalism|Records Management|Science Communication|Strategic Communication|Technical Communication|User Experience Research"],
    ["092", "Social care and human services", "Child and Family Services|Gerontology|Human Services Administration|Mental Health Services|Occupational Social Work|Social Care Practice|Substance Use Counselling|Community Mental Health|Disability Support Studies|Family and Child Welfare"],
    ["041", "Real estate and property studies", "Commercial Property Management|Housing Finance|Property Economics|Property Investment|Property Valuation|Real Estate Development|Real Estate Finance|Facilities and Asset Management|Land Administration|Urban Property Studies"],
    ["041", "Innovation and enterprise", "Business Model Innovation|Entrepreneurial Finance|Innovation Management|Technology Commercialisation|Venture Creation|Social Entrepreneurship|Startup Management|Design Entrepreneurship|Family Business Management|Innovation Policy"],
    ["052", "Sustainability and development", "Circular Economy|Corporate Sustainability|Development Planning|Environmental Governance|Environmental Economics|Humanitarian Logistics|International Development Practice|Sustainable Development|Sustainability Reporting|Disaster Risk Reduction"],
    ["071", "Materials and industrial technology", "Advanced Materials Engineering|Ceramic Engineering|Composites Engineering|Corrosion Engineering|Metallurgical Engineering|Nanotechnology Engineering|Quality Engineering|Reliability Engineering|Textile Engineering|Industrial Design Engineering"],
    ["091", "Health technology and informatics", "Clinical Informatics|Digital Health|Health Information Systems|Medical Device Engineering|Medical Physics and Imaging|Telehealth Systems|Biomedical Instrumentation|Clinical Data Science|Healthcare Operations|Medical Technology"],
    ["054", "Statistics and quantitative methods", "Applied Statistics|Bayesian Statistics|Financial Statistics|Industrial Statistics|Statistical Computing|Survey Methodology|Time Series Analysis|Quantitative Social Research|Risk Analytics|Statistical Data Science"],
    ["031", "International development and humanitarian practice", "Aid and Development|Conflict and Development|Development Finance|Humanitarian Action|Humanitarian Studies|International Cooperation|International Development Economics|Migration and Development|Post-Conflict Reconstruction|Sustainable Livelihoods"],
    ["021", "Music and performing arts", "Acting|Arts Administration|Choreography|Dance Performance|Music Education|Musicology|Orchestral Performance|Theatre Directing|Theatre Design|Voice Performance"],
    ["072", "Food, materials and process technology", "Bioprocess Engineering|Food Process Engineering|Industrial Biotechnology|Materials Processing|Pharmaceutical Engineering|Process Control|Pulp and Paper Technology|Quality Assurance Science|Textile Technology|Water Process Technology"],
    ["041", "Banking, insurance and investment", "Banking and Finance|Financial Regulation|Insurance Management|Investment Analysis|Investment Banking|Pension Management|Portfolio Management|Private Equity Studies|Wealth Management|FinTech and Digital Banking"],
    ["073", "Construction and surveying", "Building Information Modelling|Building Surveying|Construction Project Management|Construction Safety|Cost Engineering|Facilities Engineering|Infrastructure Finance|Quantity Surveying and Cost Management|Real Estate Construction|Structural Building Design"],
    ["081", "Food, nutrition and consumer sciences", "Community Nutrition|Dietetics Practice|Food Product Development|Food Quality Management|Human Nutrition|Nutritional Epidemiology|Public Health Nutrition|Sensory Science|Sports Nutrition Science|Sustainable Nutrition"],
    ["031", "Archaeology and cultural studies", "Archaeological Science|Bioarchaeology|Cultural Heritage Management|Cultural Resource Management|Ethnomusicology|Historical Archaeology|Indigenous Studies|Material Culture Studies|Public Archaeology|Visual Culture"],
    ["011", "Education systems and policy", "Comparative Education|Education and International Development|Education Economics|Education Measurement|Education Research|Education Technology Policy|Inclusive Education Policy|Learning Design|Teacher Professional Development|Workplace Learning"],
    ["061", "Emerging and interdisciplinary technology", "Computational Biology|Computational Finance|Digital Agriculture|Digital Humanities Technology|Environmental Data Science|Human-Robot Interaction|Medical Artificial Intelligence|Quantum Software|Smart Manufacturing|Sustainable Computing"],
  ].map(([code, field, raw]) => ({ code, field, names: raw.split("|") }));
  disciplines.push(...expandedDisciplines);

  const slug = (value) => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const disciplinesFlat = disciplines.flatMap((group) => group.names.map((name) => ({ ...group, name })));
  const seenDisciplines = new Set();
  const uniqueDisciplines = disciplinesFlat.filter((item) => {
    const key = item.name.toLowerCase();
    if (seenDisciplines.has(key)) return false;
    seenDisciplines.add(key);
    return true;
  });

  const getUndergradPrefix = (item) => {
    if (item.name === "Medicine") return "MBChB";
    if (item.name === "Law") return "LLB";
    if (item.name === "Pharmacy") return "BPharm";
    if (item.name === "Dentistry") return "BDS";
    if (item.name === "Architecture") return "BArch";
    if (item.code === "071") return "BEng";
    if (item.code === "011") return "BEd";
    if (item.code === "021") return "BA";
    if (["031", "041"].includes(item.code) && !["Accounting", "Finance", "Economics", "Business Analytics", "Actuarial Science"].includes(item.name)) return "BA";
    return "BSc";
  };
  const commonAliases = {
    "Computer Science": ["Computing", "Computer Studies", "CS"],
    "Information Technology": ["IT", "ICT", "Information and Communication Technology"],
    "Artificial Intelligence": ["AI", "Intelligent Systems"],
    "Machine Learning": ["ML", "Statistical Learning"],
    "Data Science": ["Data Analytics", "Data Analysis"],
    "Cybersecurity": ["Cyber Security", "Information Security"],
    "Software Engineering": ["Software Development Engineering"],
    "Business Administration": ["Business Management", "Management Studies"],
    "Public Health": ["Population Health"],
    "International Relations": ["International Studies", "IR"],
    "Electrical Engineering": ["Electrical and Electronic Engineering"],
    "Medicine": ["Medical Studies", "Medical Science"],
    "Law": ["Legal Studies"],
    "Psychology": ["Behavioural Science", "Behavioral Science"],
    "Environmental Science": ["Environmental Studies"],
  };
  const getMastersPrefix = (item) => {
    if (item.name === "Business Administration") return "MBA";
    if (item.name === "Law" || item.name.includes("Law")) return "LLM";
    if (item.name === "Public Health") return "MPH";
    if (item.name === "Education" || item.name.endsWith("Education") || item.code === "011") return "MEd";
    if (item.code === "071") return "MEng";
    if (item.code === "021" || item.code === "031") return "MA";
    return "MSc";
  };
  const countryVariants = (prefix, item) => {
    const title = `${prefix} ${item.name}`;
    const variants = [{ countries: ["*"], name: title }];
    if (["BSc", "BEng", "BEd", "BArch", "BPharm", "BDS"].includes(prefix)) {
      const usPrefix = prefix === "BSc" ? "BS" : prefix;
      variants.push({ countries: ["US"], name: `${usPrefix} in ${item.name}` });
      variants.push({ countries: ["GB", "CA", "AU", "NZ"], name: title });
      variants.push({ countries: ["FR", "TG", "CI", "SN", "MA"], name: `Licence ${item.name}` });
      if (prefix === "BSc") {
        variants.push({ countries: ["CA"], name: `Bachelor of Science in ${item.name} (Honours)` });
        variants.push({ countries: ["AU"], name: `Bachelor of Science in ${item.name} (Honours)` });
      }
      if (prefix === "BEng") {
        variants.push({ countries: ["GB"], name: `MEng in ${item.name} (integrated master's)` });
      }
    }
    if (["MSc", "MEng", "MEd", "MA", "MBA", "MPH", "LLM"].includes(prefix)) {
      variants.push({ countries: ["US", "GB", "CA", "AU", "NZ"], name: title });
      variants.push({ countries: ["FR", "TG", "CI", "SN", "MA"], name: `Master ${item.name}` });
    }
    if (prefix === "BSc") variants.push({ countries: ["DE"], name: `Bachelor of Science in ${item.name}` });
    if (prefix === "BA") variants.push({ countries: ["DE"], name: `Bachelor of Arts in ${item.name}` });
    if (prefix === "BEng") variants.push({ countries: ["DE"], name: `Bachelor of Engineering in ${item.name}` });
    if (prefix === "MSc") variants.push({ countries: ["DE"], name: `Master of Science in ${item.name}` });
    if (prefix === "MA") variants.push({ countries: ["DE"], name: `Master of Arts in ${item.name}` });
    if (["MBChB", "LLB", "BPharm", "BDS"].includes(prefix) && ["Medicine", "Law", "Dentistry", "Pharmacy"].includes(item.name)) {
      variants.push({ countries: ["DE"], name: `Staatsexamen in ${item.name}` });
    }
    if (prefix === "Postgraduate Certificate in") {
      variants.push({ countries: ["GB", "IE"], name: `PGCert ${item.name}` });
      variants.push({ countries: ["AU", "NZ"], name: `Graduate Certificate in ${item.name}` });
    }
    if (prefix === "Postgraduate Diploma in") {
      variants.push({ countries: ["GB", "IE"], name: `PGDip ${item.name}` });
      variants.push({ countries: ["AU", "NZ"], name: `Graduate Diploma in ${item.name}` });
    }
    return variants;
  };
  const makeRecord = (item, level, prefix, entryPathway, suffix = "") => {
    const programmeName = `${prefix} ${item.name}${suffix}`;
    const id = `${level}-${slug(item.name)}${suffix ? `-${slug(suffix)}` : ""}`;
    return {
      id,
      officialName: programmeName,
      alternativeNames: [...new Set([
        ...countryVariants(prefix, item).map((variant) => variant.name).filter((name) => name !== programmeName),
        ...(commonAliases[item.name] || []),
      ])],
      academicDiscipline: item.field,
      specialisation: item.name,
      educationLevel: level,
      qualificationType: prefix,
      countryCodes: ["*"],
      educationSystems: ["International; country equivalencies vary"],
      qualificationVariants: countryVariants(prefix, item),
      entryPathway,
      studyMode: "Set by the institution",
      description: `${programmeName} is a programme family for discovery. Curriculum, entry rules and exact qualification title depend on the institution and country.`,
      recognitionStatus: "Institution and jurisdiction dependent; not individually verified",
      sourceReference: `UNESCO ISCED-F 2013 broad field ${item.code}; qualification title and programme availability require institution and national-framework verification.`,
      academicClassification: { system: "UNESCO ISCED-F 2013", code: item.code, broadField: item.field },
      iscedFieldCode: item.code,
      active: true,
    };
  };

  const catalogue = [];
  uniqueDisciplines.forEach((item) => {
    const undergraduate = getUndergradPrefix(item);
    const masters = getMastersPrefix(item);
    catalogue.push(makeRecord(item, "undergraduate", undergraduate, "Upper secondary or equivalent"));
    catalogue.push(makeRecord(item, "masters", masters, "Recognised bachelor's degree"));
    const doctoralPrefix = item.name === "Education" ? "EdD" : item.name === "Business Administration" ? "DBA" : item.name === "Public Health" ? "DrPH" : item.name === "Law" ? "SJD" : item.code === "071" ? "DEng" : "PhD";
    catalogue.push(makeRecord(item, "doctoral", doctoralPrefix, "Relevant master's degree or equivalent"));
  });

  uniqueDisciplines.forEach((item) => {
    catalogue.push(makeRecord(item, "postgraduate-certificate", "Postgraduate Certificate in", "Recognised bachelor's degree"));
    catalogue.push(makeRecord(item, "postgraduate-diploma", "Postgraduate Diploma in", "Recognised bachelor's degree"));
  });

  const appliedProgrammes = [
    ["Computing and technology", "Information Technology Support|Computer Applications|Web Development|Network Administration|Cybersecurity Foundations|Cloud Support|Data Analytics|Software Development|Digital Media Production|Database Administration|Computer Hardware|IT Service Management"],
    ["Business and administration", "Business Administration|Accounting and Bookkeeping|Marketing Practice|Office Administration|Human Resource Practice|Procurement and Supply|Customer Service|Entrepreneurship|Banking Operations|Project Coordination|Payroll Administration|Business Communication"],
    ["Engineering and trades", "Electrical Installation|Welding and Fabrication|Automotive Servicing|Mechanical Engineering Technology|Civil Engineering Technology|Plumbing|Refrigeration and Air Conditioning|Renewable Energy Systems|Carpentry and Joinery|Construction Technology|Electronics Technology|Industrial Maintenance"],
    ["Health and community services", "Community Health Support|Medical Laboratory Assistance|Pharmacy Support|Patient Care|Health Information Management|Nutrition Practice|Emergency Medical Care|Dental Technology|Medical Imaging Support|Caregiving Practice|Public Health Practice|Rehabilitation Assistance"],
    ["Agriculture and environment", "Agricultural Technology|Crop Production|Animal Production|Agribusiness|Food Processing|Horticulture|Fisheries and Aquaculture|Forestry Practice|Environmental Monitoring|Soil and Water Management|Food Safety|Farm Management"],
    ["Creative industries and services", "Graphic Design|Fashion Design|Film and Video Production|Photography|Culinary Arts|Hospitality Operations|Tourism Services|Event Management|Animation|Music Production|Interior Design|Sports Coaching"],
  ].flatMap(([field, raw]) => raw.split("|").map((name) => ({ field, name })));

  const appliedSeen = new Set();
  appliedProgrammes.forEach((item) => {
    const key = item.name.toLowerCase();
    if (appliedSeen.has(key)) return;
    appliedSeen.add(key);
    ["certificate", "diploma"].forEach((level) => {
      const prefix = level === "certificate" ? "Certificate in" : "Diploma in";
      const base = { ...item, code: item.field.includes("Comput") ? "061" : item.field.includes("Business") ? "041" : item.field.includes("Health") ? "091" : item.field.includes("Agriculture") ? "081" : item.field.includes("Engineering") ? "071" : "101" };
      catalogue.push(makeRecord(base, level, prefix, "Secondary or equivalent; local entry rules apply"));
    });
  });

  const associateDisciplines = ["Computer Science", "Engineering", "Business", "Accounting", "Information Technology", "Nursing", "Criminal Justice", "Psychology", "Liberal Arts", "Graphic Design", "Hospitality Management", "Biology", "Health Sciences", "Early Childhood Education", "Paralegal Studies", "Cybersecurity", "Marketing", "Agriculture", "Environmental Studies", "Mechanical Engineering Technology", "Civil Engineering Technology", "Web Development", "Culinary Arts", "Communication Studies", "Social Work", "Data Analytics", "Public Health", "Supply Chain Management", "Automotive Technology", "Human Services"];
  associateDisciplines.forEach((name) => {
    const item = uniqueDisciplines.find((candidate) => candidate.name === name) || { name, field: "Applied and associate degree programmes", code: "041" };
    catalogue.push(makeRecord(item, "associate", "Associate degree in", "Upper secondary or equivalent; offered in some systems"));
  });

  const foundationProgrammes = [
    ["Computing and digital technology", "Computing|Information Technology|Computer Science|Software Development|Cybersecurity|Data Science|Digital Media|Web Technologies"],
    ["Business and economics", "Business|Accounting|Finance|Economics|Marketing|Management|Entrepreneurship|Business Analytics"],
    ["Engineering and built environment", "Engineering|Civil Engineering|Mechanical Engineering|Electrical Engineering|Architecture|Construction|Quantity Surveying|Renewable Energy"],
    ["Health and life sciences", "Health Sciences|Medicine|Nursing|Biomedical Science|Biology|Chemistry|Psychology|Public Health"],
    ["Arts, humanities and social sciences", "Humanities|History|Languages|Literature|Philosophy|International Relations|Social Sciences|Communication"],
    ["Creative arts and design", "Fine Arts|Graphic Design|Architecture|Music|Theatre|Film Studies|Fashion Design|Visual Communication"],
    ["Agriculture and environment", "Agriculture|Environmental Science|Food Science|Ecology|Climate Science|Animal Science|Sustainability|Natural Resources"],
    ["Academic preparation", "Academic English|University Studies|Academic Writing|Research Writing|Critical Reading|Academic Communication|Mathematics|Study Skills"],
  ].flatMap(([field, raw]) => raw.split("|").map((name) => ({ field, name })));
  const foundationSeen = new Set();
  foundationProgrammes.forEach((item) => {
    const key = item.name.toLowerCase();
    if (foundationSeen.has(key)) return;
    foundationSeen.add(key);
    catalogue.push(makeRecord({ ...item, code: "001" }, "foundation", "Foundation in", "Upper secondary or equivalent; provider-specific entry rules apply"));
  });

  const uniqueRecords = [];
  const seenIds = new Set();
  catalogue.forEach((record) => {
    if (seenIds.has(record.id)) return;
    seenIds.add(record.id);
    uniqueRecords.push(record);
  });

  const countryEducationSystems = {
    GH: { name: "Ghana", lower: "Junior High School (JHS)", upper: "Senior High School (SHS)", upperLabel: "Senior High School / WASSCE", streams: ["General Science", "General Arts", "Business", "Visual Arts", "Home Economics", "Agricultural Science", "Technical programmes", "Vocational programmes", "STEM pathway", "Other recognised SHS programme"] },
    NG: { name: "Nigeria", lower: "Junior Secondary School", upper: "Senior Secondary School", upperLabel: "Senior Secondary School / SSCE", streams: ["Science stream", "Arts and humanities stream", "Commercial stream", "Technical education", "Vocational education", "Other recognised senior secondary pathway"] },
    TG: { name: "Togo", lower: "Collège / lower secondary", upper: "Lycée / upper secondary", upperLabel: "Lycée / Baccalauréat pathway", streams: ["General science", "Literature and humanities", "Economics and social sciences", "Technical education", "Vocational education", "Other recognised lycée pathway"] },
    CI: { name: "Côte d'Ivoire", lower: "Collège / lower secondary", upper: "Lycée / upper secondary", upperLabel: "Lycée / Baccalauréat pathway", streams: ["Science pathway", "Literature pathway", "Economics and social sciences", "Technical education", "Vocational education"] },
    SN: { name: "Senegal", lower: "Collège / lower secondary", upper: "Lycée / upper secondary", upperLabel: "Lycée / Baccalauréat pathway", streams: ["Science pathway", "Literature pathway", "Economics and social sciences", "Technical education", "Vocational education"] },
    ZA: { name: "South Africa", lower: "General Education and Training", upper: "National Senior Certificate", upperLabel: "National Senior Certificate / Grade 12", streams: ["Bachelor's pass pathway", "Diploma pass pathway", "Higher Certificate pathway", "Technical and vocational pathway"] },
    KE: { name: "Kenya", lower: "Junior secondary", upper: "Senior secondary", upperLabel: "Senior School / national pathway", streams: ["STEM pathway", "Social sciences pathway", "Arts and sports pathway", "Technical and vocational pathway"] },
    UG: { name: "Uganda", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "Uganda Advanced Certificate of Education", streams: ["Sciences", "Humanities", "Business and economics", "Technical and vocational pathway"] },
    RW: { name: "Rwanda", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "Upper secondary / A-level pathway", streams: ["Science combinations", "Arts and humanities", "Business studies", "Technical and vocational pathway"] },
    EG: { name: "Egypt", lower: "Preparatory education", upper: "Secondary education", upperLabel: "General or technical secondary education", streams: ["General science", "Literature and humanities", "Technical secondary", "Vocational pathway"] },
    MA: { name: "Morocco", lower: "Collège", upper: "Lycée / Baccalauréat", upperLabel: "Baccalauréat pathway", streams: ["Sciences", "Literature and humanities", "Economics and management", "Technical sciences", "Vocational pathway"] },
    ET: { name: "Ethiopia", lower: "General Secondary Education", upper: "Preparatory Secondary Education", upperLabel: "Preparatory secondary pathway", streams: ["Natural sciences", "Social sciences", "Technical and vocational pathway"] },
    US: { name: "United States", lower: "Middle school", upper: "High school", upperLabel: "High school diploma pathway", streams: ["College preparatory", "Career and Technical Education (CTE)", "International Baccalaureate pathway", "Advanced Placement pathway", "Arts pathway", "Other state-recognised high school pathway"] },
    CA: { name: "Canada", lower: "Lower secondary", upper: "Provincial secondary school", upperLabel: "Secondary diploma / provincial pathway", streams: ["University preparation", "College preparation", "CEGEP pre-university (Quebec)", "CEGEP technical (Quebec)", "Apprenticeship and skilled trades", "Other provincial pathway"] },
    MX: { name: "Mexico", lower: "Educación secundaria", upper: "Educación media superior", upperLabel: "Bachillerato / upper secondary", streams: ["General bachillerato", "Technical professional pathway", "Technological bachillerato", "Other recognised upper-secondary pathway"] },
    GB: { name: "United Kingdom", lower: "Secondary school / GCSE", upper: "Sixth form / upper secondary", upperLabel: "A levels / T Levels / Scottish Highers", streams: ["A-level academic pathway", "T Level technical pathway", "BTEC pathway", "Scottish Highers pathway", "International Baccalaureate pathway", "Other recognised upper-secondary pathway"] },
    IE: { name: "Ireland", lower: "Junior Cycle", upper: "Senior Cycle", upperLabel: "Leaving Certificate / senior cycle", streams: ["Leaving Certificate pathway", "Leaving Certificate Applied", "Further education and training", "Other senior-cycle pathway"] },
    DE: { name: "Germany", lower: "Lower secondary school", upper: "Upper secondary / Abitur", upperLabel: "Abitur / vocational upper-secondary pathway", streams: ["Gymnasium / Abitur", "Fachoberschule", "Berufsschule / dual vocational training", "Technical vocational pathway"] },
    FR: { name: "France", lower: "Collège", upper: "Lycée / Baccalauréat", upperLabel: "Baccalauréat pathway", streams: ["General baccalauréat", "Technological baccalauréat", "Vocational baccalauréat", "Other lycée pathway"] },
    NL: { name: "Netherlands", lower: "Lower secondary", upper: "HAVO / VWO / MBO", upperLabel: "HAVO, VWO or MBO pathway", streams: ["HAVO", "VWO", "MBO vocational pathway", "Other recognised upper-secondary pathway"] },
    CH: { name: "Switzerland", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "Federal Matura / vocational pathway", streams: ["Gymnasium / Matura", "Federal vocational education and training", "Specialised school", "Other recognised upper-secondary pathway"] },
    SE: { name: "Sweden", lower: "Lower secondary", upper: "Upper secondary school", upperLabel: "Gymnasieskola pathway", streams: ["Higher-education preparatory programme", "Vocational programme", "International Baccalaureate pathway"] },
    NO: { name: "Norway", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "Videregående pathway", streams: ["General studies", "Vocational education and training", "Other recognised upper-secondary pathway"] },
    FI: { name: "Finland", lower: "Basic education", upper: "Upper secondary", upperLabel: "General or vocational upper secondary", streams: ["General upper secondary", "Vocational qualification", "Other recognised upper-secondary pathway"] },
    IT: { name: "Italy", lower: "Scuola secondaria di primo grado", upper: "Upper secondary", upperLabel: "Liceo / technical / vocational pathway", streams: ["Liceo", "Technical institute", "Vocational institute", "Other recognised pathway"] },
    ES: { name: "Spain", lower: "Educación secundaria obligatoria", upper: "Bachillerato / vocational study", upperLabel: "Bachillerato / Formación Profesional", streams: ["Bachillerato sciences and technology", "Bachillerato humanities and social sciences", "Bachillerato arts", "Vocational training pathway"] },
    AU: { name: "Australia", lower: "Secondary school", upper: "Senior secondary certificate", upperLabel: "Senior secondary / state certificate", streams: ["ATAR university pathway", "Vocational Education and Training (VET)", "International Baccalaureate pathway", "Other state senior-secondary pathway"] },
    NZ: { name: "New Zealand", lower: "Intermediate / secondary", upper: "Senior secondary", upperLabel: "NCEA / senior secondary pathway", streams: ["NCEA academic pathway", "NCEA vocational pathway", "International Baccalaureate pathway"] },
    IN: { name: "India", lower: "Secondary school / Class 10", upper: "Senior secondary / Class 12", upperLabel: "Higher Secondary / Class 12", streams: ["Science stream", "Commerce stream", "Humanities stream", "Vocational education pathway"] },
    JP: { name: "Japan", lower: "Lower secondary school", upper: "Upper secondary school", upperLabel: "High school / upper-secondary pathway", streams: ["General academic course", "Specialised vocational course", "Integrated course", "International pathway"] },
    CN: { name: "China", lower: "Junior secondary", upper: "Senior high school", upperLabel: "Senior high / vocational secondary pathway", streams: ["Academic senior high school", "Secondary vocational education", "Technical pathway"] },
    KR: { name: "South Korea", lower: "Middle school", upper: "High school", upperLabel: "High school / vocational pathway", streams: ["General high school", "Special-purpose high school", "Vocational high school"] },
    SG: { name: "Singapore", lower: "Secondary education", upper: "Post-secondary education", upperLabel: "A-level / polytechnic / ITE pathway", streams: ["Junior college / A-level", "Polytechnic diploma", "ITE technical pathway", "International Baccalaureate"] },
    MY: { name: "Malaysia", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "SPM / STPM / technical pathway", streams: ["Science stream", "Arts and humanities stream", "Technical and vocational pathway"] },
    ID: { name: "Indonesia", lower: "Lower secondary", upper: "Upper secondary", upperLabel: "SMA / SMK pathway", streams: ["SMA academic pathway", "SMK vocational pathway", "Madrasah Aliyah pathway"] },
    BR: { name: "Brazil", lower: "Ensino fundamental", upper: "Ensino médio", upperLabel: "Ensino médio / technical pathway", streams: ["Academic secondary pathway", "Technical and vocational pathway"] },
    AR: { name: "Argentina", lower: "Educación secundaria básica", upper: "Educación secundaria orientada", upperLabel: "Upper secondary / technical pathway", streams: ["Sciences", "Humanities and social sciences", "Technical education"] },
    CL: { name: "Chile", lower: "Educación básica", upper: "Educación media", upperLabel: "Educación media / technical pathway", streams: ["Humanistic-scientific pathway", "Technical-professional pathway"] },
    CO: { name: "Colombia", lower: "Educación básica secundaria", upper: "Educación media", upperLabel: "Bachillerato / technical pathway", streams: ["Academic bachillerato", "Technical bachillerato", "Other recognised pathway"] },
    SA: { name: "Saudi Arabia", lower: "Intermediate education", upper: "Secondary education", upperLabel: "General / technical secondary pathway", streams: ["General secondary pathway", "Technical and vocational pathway"] },
    AE: { name: "United Arab Emirates", lower: "Cycle 2 education", upper: "Cycle 3 / secondary", upperLabel: "General / advanced / applied secondary pathway", streams: ["General stream", "Advanced stream", "Applied stream", "Technical and vocational pathway"] },
  };
  Object.values(countryEducationSystems).forEach((system) => {
    system.sourceReference = "Initial pathway guidance; confirm current qualification terminology and progression rules with the national education authority.";
  });

  const catalogueCount = uniqueRecords.length;
  if (catalogueCount < 500) throw new Error(`Programme catalogue needs at least 500 distinct records; found ${catalogueCount}.`);
  window.PATHWAY_PROGRAMME_CATALOGUE = uniqueRecords;
  window.PATHWAY_EDUCATION_SYSTEMS = countryEducationSystems;
  window.PATHWAY_CATALOGUE_COUNT = catalogueCount;
})();

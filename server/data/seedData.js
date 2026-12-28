const SEED_USERS = [
  {
    key: 'citizen',
    name: 'john doe',
    email: 'citizen@civicpulse.org',
    passwordEnv: 'SEED_CITIZEN_PASSWORD',
    defaultPassword: 'citizen123',
    role: 'citizen',
    department: 'Community Resident'
  },
  {
    key: 'admin',
    name: 'admin',
    email: 'admin@cityhall.gov',
    passwordEnv: 'SEED_ADMIN_PASSWORD',
    defaultPassword: 'admin123',
    role: 'admin',
    department: 'JMC Dispatch Desk'
  }
];

// Coordinates are GeoJSON [longitude, latitude] across Jaipur civic corridors
// centered near Civil Lines / C-Scheme (~[75.7873, 26.9124]).
const SEED_ISSUES = [
  {
    title: 'Sparking distribution transformer near Ajmeri Gate crossing',
    description: 'Utility transformer on the corner pole is arcing intermittently with loud crackling noises right beside the pedestrian footpath and bus stop.',
    category: 'Electricity',
    urgency: 'Emergency',
    address: 'MI Road, near Panch Batti Circle, Jaipur',
    location: { type: 'Point', coordinates: [75.8053, 26.9167] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Electrical arcing hazard beside a high-footfall bus stop. Isolate feeder and dispatch line crew immediately.'
  },
  {
    title: 'Major water main burst flooding service lane',
    description: 'Underground supply pipe ruptured near Ashok Marg, buckling asphalt and pooling roughly 6 inches of water across the left lane during morning traffic.',
    category: 'Water',
    urgency: 'Emergency',
    address: 'Ashok Marg, C-Scheme, Jaipur',
    location: { type: 'Point', coordinates: [75.7990, 26.9065] },
    status: 'IN_PROGRESS',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Active water main rupture causing road erosion and traffic disruption. PHED isolation valve team en route.'
  },
  {
    title: 'Deep crater pothole near Tonk Road flyover ramp',
    description: 'Wide pothole roughly 2 feet across and 6 inches deep just past the merge lane, causing two-wheelers to swerve abruptly into fast traffic.',
    category: 'Roads',
    urgency: 'High',
    address: 'Tonk Road, near Gandhi Nagar Turn, Jaipur',
    location: { type: 'Point', coordinates: [75.7996, 26.8852] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'High-speed carriageway hazard with active two-wheeler risk. Schedule cold-mix patching and place warning cones.'
  },
  {
    title: 'Overflowing garbage collection point blocking footpath',
    description: 'Municipal waste bin has not been cleared for four days; debris has spilled onto the footpath and is attracting stray cattle and rodents.',
    category: 'Sanitation',
    urgency: 'Medium',
    address: 'Amrapali Circle, Vaishali Nagar, Jaipur',
    location: { type: 'Point', coordinates: [75.7436, 26.9114] },
    status: 'IN_PROGRESS',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Sanitation overflow obstructing pedestrian access. Assign sanitation tipper truck and disinfectant spray.'
  },
  {
    title: 'Fallen tree limb obstructing lane beside metro exit',
    description: 'Windstorm snapped a heavy neem branch across the left service road near the metro station gate, forcing cyclists into the main road.',
    category: 'Safety',
    urgency: 'Medium',
    address: 'Ajmer Road, Civil Lines Metro Gate 2, Jaipur',
    location: { type: 'Point', coordinates: [75.7835, 26.9096] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Partial roadway obstruction near transit exit. Dispatch horticulture clearing team to cut and haul limb.'
  },
  {
    title: 'Non-functional streetlights along Collectorate stretch',
    description: 'Three consecutive LED streetlight poles are dark after sunset, reducing visibility at the main roundabout pedestrian crossing.',
    category: 'Electricity',
    urgency: 'Low',
    address: 'Collectorate Circle, Bani Park, Jaipur',
    location: { type: 'Point', coordinates: [75.7924, 26.9255] },
    status: 'RESOLVED',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Completed routine electrical maintenance. Faulty relay replaced and all three poles verified operational.'
  },
  {
    title: 'Cracked storm drain cover along Gaurav Tower lane',
    description: 'Concrete slab covering the roadside drainage chamber is split down the middle, leaving an exposed gap near shop entrances.',
    category: 'Roads',
    urgency: 'High',
    address: 'Gaurav Tower Marg, Malviya Nagar, Jaipur',
    location: { type: 'Point', coordinates: [75.8058, 26.8549] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Open drain hazard on busy commercial lane. Barricade immediately and replace precast concrete slab.'
  },
  {
    title: 'Duplicate wall graffiti complaint on Madhyam Marg',
    description: 'Second report submitted for fading graffiti on the divider wall already queued under an active beautification work order.',
    category: 'Sanitation',
    urgency: 'Low',
    address: 'Madhyam Marg, Shipra Path, Mansarovar, Jaipur',
    location: { type: 'Point', coordinates: [75.7646, 26.8562] },
    status: 'REJECTED',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Closed as duplicate of an existing maintenance work order covering the same divider stretch.'
  },
  // Cluster around Ram Nagar / Sodala, Jaipur (public landmarks & roads)
  {
    title: 'Broken manhole rim beside Ram Nagar Metro exit',
    description: 'Cast-iron manhole frame on the corner turn has shifted loose, leaving a sharp gap right where autos and two-wheelers pull up to pick up passengers.',
    category: 'Roads',
    urgency: 'High',
    address: 'Ram Nagar Metro Station Road, Sodala, Jaipur',
    location: { type: 'Point', coordinates: [75.7747, 26.9019] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Loose manhole frame at busy transit pickup point. Place warning cones and dispatch road repair crew.'
  },
  {
    title: 'Water pipeline seepage pooling on Ram Nagar link lane',
    description: 'Continuous clean-water seepage from a joint valve is soaking the lane edge and making the paved surface slippery for scooters since early morning.',
    category: 'Water',
    urgency: 'Medium',
    address: 'Ram Nagar Main Road, Sodala, Jaipur',
    location: { type: 'Point', coordinates: [75.7735, 26.9017] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Valve joint leak causing localized pooling. Assign PHED maintenance team to inspect and reseal joint.'
  },
  {
    title: 'Low-hanging service cable sparking near Hawa Sadak shops',
    description: 'Overhead insulated wire sagged after wind gusts and is brushing against an iron signboard with occasional faint sparks near the market row.',
    category: 'Electricity',
    urgency: 'Emergency',
    address: 'Hawa Sadak Main Market, Sodala, Jaipur',
    location: { type: 'Point', coordinates: [75.7808, 26.9013] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Live low-hanging cable touching metal signage in market area. Cut power immediately and re-tension span.'
  },
  {
    title: 'Uncollected vegetable market waste near New Sanganer Road',
    description: 'Heaps of rotting produce waste left beside the roadside collection point are emitting a strong odour and blocking half the service path.',
    category: 'Sanitation',
    urgency: 'Medium',
    address: 'New Sanganer Road, near Sodala crossing, Jaipur',
    location: { type: 'Point', coordinates: [75.7712, 26.8984] },
    status: 'IN_PROGRESS',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Commercial organic waste accumulation. Sanitation loader truck assigned for clearance and lime dusting.'
  },
  {
    title: 'Tilted streetlight pole leaning toward footpath in Shyam Nagar',
    description: 'Metal streetlight pole near the turn appears bent at the base plate following a minor vehicle scrape and leans slightly over the pedestrian edge.',
    category: 'Safety',
    urgency: 'High',
    address: 'Shyam Nagar Main Circle, Jaipur',
    location: { type: 'Point', coordinates: [75.7677, 26.8970] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Structurally compromised roadside pole. Secure perimeter and schedule pole straightening or replacement.'
  },
  {
    title: 'Choked roadside drain overflowing in Vivek Vihar',
    description: 'Plastic bags and silt have blocked the stormwater grating, causing stagnant greywater to back up into the residential side lane.',
    category: 'Water',
    urgency: 'Medium',
    address: 'Vivek Vihar, New Sanganer Road, Jaipur',
    location: { type: 'Point', coordinates: [75.7655, 26.8876] },
    status: 'IN_PROGRESS',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Blocked stormwater grate causing localized waterlogging. Desilting crew scheduled with suction unit.'
  },
  {
    title: 'Patched road depression sinking again at Swej Farm turn',
    description: 'Previous trench backfill settled sharply after water seepage, leaving a wide uneven dip across the turning lane near Swej Farm.',
    category: 'Roads',
    urgency: 'Low',
    address: 'Swej Farm Main Road, Sodala, Jaipur',
    location: { type: 'Point', coordinates: [75.7695, 26.8848] },
    status: 'RESOLVED',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Compacted sub-base and laid fresh bituminous patch flush with surrounding carriageway.'
  },
  // Cluster around NIT Jalandhar, Punjab & nearby GT Road (NH-44) areas
  {
    title: 'Deep potholes along service road outside NIT Jalandhar gate',
    description: 'Cluster of broken asphalt patches right outside the main campus exit on the GT Road service lane, slowing down auto-rickshaws and cyclists during peak hours.',
    category: 'Roads',
    urgency: 'High',
    address: 'NIT Jalandhar Main Gate, GT Road (NH-44), Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.5358, 31.3959] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'High-traffic campus approach road hazard. Prioritise bituminous patching along service lane.'
  },
  {
    title: 'Pole transformer sparking along GT Road near NIT Jalandhar',
    description: 'Roadside distribution pole near the northern service road bend is emitting sparks and leaving the pedestrian stretch completely dark after 7 PM.',
    category: 'Electricity',
    urgency: 'Emergency',
    address: 'GT Road Service Lane, near NIT Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.5345, 31.3982] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Active electrical fault near highway service lane. Isolate feeder and dispatch PSPCL line crew.'
  },
  {
    title: 'Blocked culvert causing waterlogging near Suranussi crossing',
    description: 'Silt and debris have choked the roadside drain beside the approach road, leaving standing water across the outer lane near the railway crossing.',
    category: 'Water',
    urgency: 'Medium',
    address: 'Suranussi Railway Crossing Road, Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.5439, 31.3762] },
    status: 'IN_PROGRESS',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Storm drain blockage causing recurring waterlogging. Desilting crew assigned for clearance.'
  },
  {
    title: 'Overflowing market waste pile near Maqsudan Chowk',
    description: 'Roadside waste dump near the vegetable mandi turn has spilled into the carriageway, obstructing turning traffic and creating a strong odour.',
    category: 'Sanitation',
    urgency: 'Medium',
    address: 'Maqsudan Chowk, Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.5379, 31.3610] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Uncollected commercial waste spilling onto junction. Schedule loader pickup and sweep lane.'
  },
  {
    title: 'Damaged roadside guardrail along GT Road towards Kartarpur',
    description: 'A bent section of steel guardrail juts slightly toward the two-wheeler shoulder along the highway bend near Kartarpur.',
    category: 'Safety',
    urgency: 'High',
    address: 'GT Road (NH-44), near Kartarpur, Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.5000, 31.4400] },
    status: 'OPEN',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Highway shoulder obstruction posing night-time collision risk. Place reflectors and replace bent rail.'
  },
  {
    title: 'Faded crosswalk markings at PAP Chowk slip road',
    description: 'Zebra crossing paint and warning strips along the slip road near PAP Chowk were barely visible for evening commuters.',
    category: 'Roads',
    urgency: 'Low',
    address: 'PAP Chowk, Jalandhar, Punjab',
    location: { type: 'Point', coordinates: [75.6153, 31.3120] },
    status: 'RESOLVED',
    reporterKey: 'citizen',
    imageUrl: '',
    aiSummary: 'Repainted thermoplastic crosswalk markings and replaced worn reflective studs.'
  }
];

module.exports = {
  SEED_USERS,
  SEED_ISSUES
};

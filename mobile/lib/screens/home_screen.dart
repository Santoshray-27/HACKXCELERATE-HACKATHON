import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'chat_screen.dart';
import 'profile_screen.dart';
import '../services/api_client.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  bool _isVolunteer = false;
  String _userName = '';
  final List<String> _activeAlerts = [
    '⚠️ SDMA: High rainfall alert for Maharashtra coastal districts. Stay indoors.',
    '⚠️ Flood warning issued for Kalyan-Dombivli areas.'
  ];

  @override
  void initState() {
    super.initState();
    _checkProfile();
  }

  Future<void> _checkProfile() async {
    final prefs = await SharedPreferences.getInstance();
    final name = prefs.getString('name');
    if (name == null || name.isEmpty) {
      if (mounted) {
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (context) => const ProfileScreen()),
        );
      }
    } else {
      setState(() {
        _userName = name;
        _isVolunteer = prefs.getBool('is_volunteer') ?? false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('CrisisAI Support'),
        backgroundColor: Colors.red[800],
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.person),
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (context) => const ProfileScreen()),
              ).then((_) => _checkProfile());
            },
          )
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Active Broadcast Alerts
            if (_activeAlerts.isNotEmpty)
              Container(
                color: Colors.amber[100],
                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
                child: Column(
                  children: _activeAlerts
                      .map((alert) => Padding(
                            padding: const EdgeInsets.only(bottom: 6.0),
                            child: Row(
                              children: [
                                const Icon(Icons.warning_amber_rounded, color: Colors.orange, size: 20),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    alert,
                                    style: TextStyle(
                                      color: Colors.red[900],
                                      fontWeight: FontWeight.w600,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ))
                      .toList(),
                ),
              ),

            Padding(
              padding: const EdgeInsets.all(24.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Welcome back,',
                    style: TextStyle(fontSize: 16, color: Colors.grey[600]),
                  ),
                  Text(
                    _userName,
                    style: const TextStyle(fontSize: 28, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 32),

                  // Large SOS Emergency Chat Button
                  InkWell(
                    onTap: () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(builder: (context) => const ChatScreen()),
                      );
                    },
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: Colors.red[800],
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.red.withOpacity(0.3),
                            blurRadius: 12,
                            offset: const Offset(0, 6),
                          )
                        ],
                      ),
                      child: const Row(
                        children: [
                          Icon(Icons.chat_bubble_outline_rounded, color: Colors.white, size: 48),
                          SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Report Emergency',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 20,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                SizedBox(height: 4),
                                Text(
                                  'Start immediate intake chat with Crisis AI. Speaks multiple Indian languages.',
                                  style: TextStyle(color: Colors.white70, fontSize: 13),
                                ),
                              ],
                            ),
                          ),
                          Icon(Icons.arrow_forward_ios, color: Colors.white, size: 20),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 24),

                  // Crowdsource Register Shelter
                  Card(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    elevation: 2,
                    child: ListTile(
                      leading: Icon(Icons.home_work_outlined, color: Colors.blue[800], size: 36),
                      title: const Text(
                        'Offer Temporary Shelter',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                      subtitle: const Text('Host displaced citizens at your vacant community hall, banquet, or home.'),
                      trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                      onTap: () {
                        _showRegisterShelterDialog(context);
                      },
                    ),
                  ),

                  const SizedBox(height: 24),

                  // Volunteer Actions (Conditional on _isVolunteer)
                  Text(
                    'VOLUNTEER SERVICES',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                      color: Colors.grey[600],
                      letterSpacing: 1.2,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (_isVolunteer)
                    Card(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      elevation: 2,
                      color: Colors.green[50],
                      child: ListTile(
                        leading: Icon(Icons.volunteer_activism_outlined, color: Colors.green[800], size: 36),
                        title: const Text(
                          'Active Relief Tasks',
                          style: TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: const Text('Check for emergency food, water, or first aid delivery requests in your 2km neighborhood.'),
                        trailing: CircleAvatar(
                          backgroundColor: Colors.green[800],
                          radius: 12,
                          child: const Text(
                            '2',
                            style: TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold),
                          ),
                        ),
                        onTap: () {
                          // Will open Volunteer tasks screen
                          _showVolunteerTasksDialog(context);
                        },
                      ),
                    )
                  else
                    Card(
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      elevation: 1,
                      child: ListTile(
                        leading: Icon(Icons.info_outline, color: Colors.grey[600]),
                        title: const Text('Join the neighborhood volunteer force'),
                        subtitle: const Text('Turn on Volunteer Mode in your Profile to help during active disasters.'),
                        onTap: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (context) => const ProfileScreen()),
                          ).then((_) => _checkProfile());
                        },
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showRegisterShelterDialog(BuildContext context) {
    String shelterName = '';
    String capacity = '';
    String contactPhone = '';
    String facilities = '';
    bool submitting = false;
    
    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) {
          return AlertDialog(
            title: const Text('Register Space as Shelter'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    decoration: const InputDecoration(labelText: 'Shelter Name (e.g. Kalyan Banquet Hall)'),
                    onChanged: (val) => shelterName = val,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    decoration: const InputDecoration(labelText: 'Max Capacity (e.g. 50 people)'),
                    keyboardType: TextInputType.number,
                    onChanged: (val) => capacity = val,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    decoration: const InputDecoration(labelText: 'Contact Phone Number'),
                    keyboardType: TextInputType.phone,
                    onChanged: (val) => contactPhone = val,
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    decoration: const InputDecoration(labelText: 'Special Facilities (e.g. Drinking Water, First Aid)'),
                    onChanged: (val) => facilities = val,
                  ),
                  if (submitting) const Padding(padding: EdgeInsets.only(top: 16), child: CircularProgressIndicator()),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: submitting ? null : () => Navigator.pop(context),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: submitting ? null : () async {
                  setState(() => submitting = true);
                  try {
                    await ApiClient().registerShelter({
                      "name": shelterName,
                      "type": "general",
                      "address": "Reported via App",
                      "district": "Mumbai", // Mocked for now
                      "state": "Maharashtra",
                      "latitude": 19.0760,
                      "longitude": 72.8777,
                      "total_capacity": int.tryParse(capacity) ?? 50,
                      "current_occupancy": 0,
                      "contact_person": _userName,
                      "contact_phone": contactPhone,
                      "facilities": facilities.split(',').map((e) => e.trim()).toList(),
                    });
                    if (context.mounted) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Thank you! Shelter registered and submitted for State Authority verification.')),
                      );
                    }
                  } catch (e) {
                    setState(() => submitting = false);
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed: $e')));
                    }
                  }
                },
                child: const Text('Submit'),
              ),
            ],
          );
        }
      ),
    );
  }

  void _showVolunteerTasksDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) {
          return AlertDialog(
            title: const Row(
              children: [
                Icon(Icons.volunteer_activism, color: Colors.green),
                SizedBox(width: 8),
                Text('Active Local Tasks'),
              ],
            ),
            content: FutureBuilder<List<dynamic>>(
              future: ApiClient().getNearbyTasks(19.0760, 72.8777), // Mock coordinates
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const SizedBox(height: 100, child: Center(child: CircularProgressIndicator()));
                }
                if (snapshot.hasError) {
                  return Text('Error fetching tasks: ${snapshot.error}');
                }
                final tasks = snapshot.data ?? [];
                if (tasks.isEmpty) {
                  return const Text('No active tasks nearby at the moment.');
                }
                
                return SizedBox(
                  width: double.maxFinite,
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: tasks.length,
                    separatorBuilder: (_, __) => const Divider(),
                    itemBuilder: (context, i) {
                      final task = tasks[i];
                      return ListTile(
                        leading: const Icon(Icons.local_hospital_outlined, color: Colors.red),
                        title: Text(task['title'] ?? 'Task'),
                        subtitle: Text(task['description'] ?? ''),
                        trailing: ElevatedButton(
                          onPressed: () async {
                            try {
                              await ApiClient().acceptTask(task['id'], _userName);
                              if (context.mounted) {
                                Navigator.pop(context);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Task accepted! Navigating to site...')),
                                );
                              }
                            } catch (e) {
                              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed: $e')));
                            }
                          },
                          child: const Text('Accept'),
                        ),
                      );
                    },
                  ),
                );
              }
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Close'),
              ),
            ],
          );
        }
      ),
    );
  }
}

export const pingSteps = [
	{
		step: 1,
		title: 'DNS Resolution (Domain -> IP)',
		layer: 'Layer 7 (Application) -> Layer 4 (UDP)',
		protocol: 'DNS (UDP Port 53)',
		desc: "User executes 'ping google.com'. Before any route lookup can happen, the OS resolver checks /etc/hosts, systemd-resolved, and local DNS cache. If uncached, a UDP query is sent to the nameserver in /etc/resolv.conf, resolving 'google.com' to an IPv4 address (e.g. 142.250.190.46).",
		dataPacket: 'DNS Query: google.com (Type A) -> Answer: 142.250.190.46 | Port 53'
	},
	{
		step: 2,
		title: 'Local Socket & Kernel Route Lookup',
		layer: 'Layer 3 (Network)',
		protocol: 'Kernel Socket / Routing Table',
		desc: "With the destination IP resolved, the ping binary opens a raw socket socket(AF_INET, SOCK_RAW, IPPROTO_ICMP). The kernel checks its routing table ('ip route') to determine the outgoing interface (eth0) and next-hop Default Gateway IP (10.240.0.1).",
		dataPacket: 'Local Source: 10.240.0.45 | Dest IP: 142.250.190.46 | Next Hop: 10.240.0.1'
	},
	{
		step: 3,
		title: 'ARP Resolution (Gateway MAC Discovery)',
		layer: 'Layer 2 (Data Link)',
		protocol: 'ARP (Address Resolution Protocol)',
		desc: "Since 142.250.190.46 is outside the local /24 subnet, the host targets the Default Gateway (10.240.0.1). The kernel checks its ARP cache ('ip neighbor'). If missing, an ARP Request broadcast ('Who has 10.240.0.1?') is sent over Ethernet. The gateway responds with its MAC address.",
		dataPacket:
			'ARP Request: Broadcast (ff:ff:ff:ff:ff:ff) -> ARP Reply: Gateway MAC (e0:d5:5e:a1:b2:c3)'
	},
	{
		step: 4,
		title: 'ICMP Echo Request Frame Assembly',
		layer: 'Layer 2 -> Layer 3',
		protocol: 'ICMP (Type 8, Code 0) / IPv4',
		desc: 'The kernel constructs an ICMP Echo Request payload containing timestamp telemetry and payload bytes. An IPv4 header is attached (Protocol 1, TTL=64, Src=10.240.0.45, Dst=142.250.190.46). An Ethernet II frame encapsulates the packet with Destination MAC set to Gateway MAC.',
		dataPacket:
			'Frame: [Dst MAC: e0:d5:5e:a1:b2:c3 | Src MAC: 00:0a:95:9d:68:16] [IP: 10.240.0.45 -> 142.250.190.46] [ICMP Type 8]'
	},
	{
		step: 5,
		title: 'L3 Transit & Hop-by-Hop Routing',
		layer: 'Layer 3 (Network)',
		protocol: 'IP / BGP / OSPF',
		desc: 'The packet leaves the server NIC via SFP+ transceiver. Switches perform Layer 2 forwarding. Routers strip the Layer 2 header, decrement TTL by 1, recalculate IP checksum, re-encapsulate with next-hop destination MAC, and route packet across WAN backbones using BGP routing tables.',
		dataPacket: 'Hop 1 Gateway -> Hop 2 ISP Edge -> Hop 3 Google Edge Router (TTL: 64 -> 63 -> 58)'
	},
	{
		step: 6,
		title: 'Target Reception & Echo Reply',
		layer: 'Layer 3 -> Layer 7',
		protocol: 'ICMP (Type 0, Code 0)',
		desc: "Google's edge host receives the frame, verifies the IP/ICMP checksum, and processes ICMP Type 8. It builds an ICMP Echo Reply (Type 0, Code 0) by swapping source and destination IP addresses, then encapsulates it for its own next-hop gateway MAC across the return path.",
		dataPacket: 'ICMP Echo Reply (Type 0) Src: 142.250.190.46 -> Dst: 10.240.0.45'
	},
	{
		step: 7,
		title: 'Socket Delivery & RTT Calculation',
		layer: 'Application / Terminal',
		protocol: 'ICMP / System Clock',
		desc: "The local server NIC receives the reply frame. The kernel pushes payload to the waiting raw socket. The 'ping' CLI process computes Round-Trip Time (RTT = T_receive - T_send) and displays output: '64 bytes from 142.250.190.46: icmp_seq=1 ttl=116 time=14.2 ms'.",
		dataPacket: 'Result: 64 Bytes | Sequence: 1 | TTL: 116 | RTT: 14.2ms | Status: 0% Packet Loss'
	}
];

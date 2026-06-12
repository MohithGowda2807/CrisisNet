"""
Compression Engine — Huffman Coding for emergency broadcast data compression.
"""

import heapq
from collections import Counter


class HuffmanNode:
    """Node in a Huffman tree."""
    def __init__(self, char=None, freq=0, left=None, right=None):
        self.char = char
        self.freq = freq
        self.left = left
        self.right = right

    def __lt__(self, other):
        return self.freq < other.freq


def huffman_encode(text: str) -> dict:
    """
    Huffman Coding for emergency broadcast message compression.
    
    Builds a Huffman tree from character frequencies, generates
    optimal prefix codes, and encodes the message.
    
    Returns encoding table, compressed bits, tree structure, and metrics.
    """
    if not text:
        return {
            "algorithm": "Huffman Coding",
            "original_text": "",
            "encoded_bits": "",
            "compression_ratio": 0,
            "code_table": {},
            "tree_structure": {},
            "original_size_bits": 0,
            "compressed_size_bits": 0,
            "description": "Empty input text.",
        }

    operations = 0

    # Count character frequencies
    freq = Counter(text)
    operations += len(text)

    # Build priority queue of leaf nodes
    heap = []
    for char, count in freq.items():
        heapq.heappush(heap, HuffmanNode(char=char, freq=count))
        operations += 1

    build_steps = []

    # Build Huffman tree
    while len(heap) > 1:
        left = heapq.heappop(heap)
        right = heapq.heappop(heap)
        merged = HuffmanNode(freq=left.freq + right.freq, left=left, right=right)
        heapq.heappush(heap, merged)
        operations += 3

        build_steps.append({
            "merged_freq": merged.freq,
            "left": left.char or f"internal({left.freq})",
            "right": right.char or f"internal({right.freq})",
        })

    root = heap[0] if heap else None

    # Generate codes
    code_table = {}

    def _generate_codes(node, current_code=""):
        nonlocal operations
        if node is None:
            return
        operations += 1
        if node.char is not None:
            code_table[node.char] = current_code or "0"
            return
        _generate_codes(node.left, current_code + "0")
        _generate_codes(node.right, current_code + "1")

    _generate_codes(root)

    # Encode text
    encoded_bits = "".join(code_table[c] for c in text)
    operations += len(text)

    # Compute metrics
    original_size = len(text) * 8  # ASCII = 8 bits per char
    compressed_size = len(encoded_bits)
    ratio = round((1 - compressed_size / original_size) * 100, 1) if original_size > 0 else 0

    # Tree structure for visualization
    def _tree_to_dict(node):
        if node is None:
            return None
        result = {"freq": node.freq}
        if node.char is not None:
            result["char"] = node.char
            result["code"] = code_table.get(node.char, "")
        else:
            result["left"] = _tree_to_dict(node.left)
            result["right"] = _tree_to_dict(node.right)
        return result

    tree_dict = _tree_to_dict(root)

    # Show only first 200 bits for readability
    display_bits = encoded_bits[:200] + ("..." if len(encoded_bits) > 200 else "")

    return {
        "algorithm": "Huffman Coding",
        "original_text": text[:200] + ("..." if len(text) > 200 else ""),
        "encoded_bits": display_bits,
        "compression_ratio": ratio,
        "code_table": code_table,
        "tree_structure": tree_dict,
        "build_steps": build_steps,
        "original_size_bits": original_size,
        "compressed_size_bits": compressed_size,
        "unique_chars": len(freq),
        "operations": operations,
        "avg_code_length": round(compressed_size / len(text), 2) if text else 0,
        "description": (
            f"Compressed {len(text)} chars ({original_size} bits) to "
            f"{compressed_size} bits. Compression ratio: {ratio}%. "
            f"{len(freq)} unique characters, avg code length: "
            f"{round(compressed_size / len(text), 2)} bits/char."
        ),
    }


# Sample emergency broadcast messages for demo
SAMPLE_BROADCASTS = [
    {
        "title": "Flood Warning — Bangalore",
        "message": (
            "EMERGENCY ALERT: Severe flooding reported in South Bangalore. "
            "All residents in Jayanagar, JP Nagar, and BTM Layout must evacuate immediately. "
            "Move to designated shelters at RVCE campus and Bangalore University grounds. "
            "Avoid low-lying areas. Do not attempt to cross flooded roads. "
            "Emergency helpline: 1077. Stay safe, stay informed."
        ),
    },
    {
        "title": "Epidemic Containment Notice",
        "message": (
            "PUBLIC HEALTH ADVISORY: Confirmed outbreak of dengue fever in multiple zones. "
            "Cases reported in Koramangala, HSR Layout, and Whitefield. "
            "Preventive measures: eliminate standing water, use mosquito repellents, "
            "wear protective clothing. Report symptoms: fever, headache, rash, joint pain. "
            "Contact nearest health center or call 104 for assistance."
        ),
    },
    {
        "title": "Relief Supply Distribution",
        "message": (
            "RELIEF UPDATE: Supply trucks dispatched to affected zones. "
            "Distribution points: Shelter A (RVCE), Shelter B (BU Grounds), "
            "Shelter C (National College). Items: water, food packets, medicines, blankets. "
            "Priority given to elderly, children, and pregnant women. "
            "Carry ID proof. Distribution starts 0600 hours tomorrow."
        ),
    },
]

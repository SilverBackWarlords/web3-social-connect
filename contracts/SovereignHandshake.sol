// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SovereignHandshake {
    string public constant name = "Detroit-Africa Handshake Beacon";
    string public constant symbol = "SVB";
    address public immutable owner;

    mapping(address => bool) public isSupporter;

    event HandshakeClaimed(address indexed supporter, uint256 timestamp);

    constructor() {
        owner = msg.sender;
    }

    function claimHandshake() external {
        require(!isSupporter[msg.sender], "Sovereign handshake already active for this node.");
        isSupporter[msg.sender] = true;
        emit HandshakeClaimed(msg.sender, block.timestamp);
    }
}

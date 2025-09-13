#!/usr/bin/env node

/**
 * Helper script to determine the correct API URL for ECS deployments
 * Run this on your API server to get the correct URL to use in ECS
 */

const os = require('os');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

async function getNetworkInfo() {
    console.log('🔍 Determining API server network information...\n');
    
    // Get local IP addresses
    const interfaces = os.networkInterfaces();
    console.log('📡 Network Interfaces:');
    
    const publicIPs = [];
    const privateIPs = [];
    
    for (const [name, nets] of Object.entries(interfaces)) {
        for (const net of nets) {
            if (net.family === 'IPv4' && !net.internal) {
                if (net.address.startsWith('10.') || net.address.startsWith('172.') || net.address.startsWith('192.168.')) {
                    privateIPs.push({ interface: name, address: net.address });
                } else {
                    publicIPs.push({ interface: name, address: net.address });
                }
            }
        }
    }
    
    console.log('🌐 Public IPs:');
    if (publicIPs.length > 0) {
        publicIPs.forEach(ip => {
            console.log(`  ${ip.interface}: ${ip.address}`);
        });
    } else {
        console.log('  No public IPs found');
    }
    
    console.log('\n🏠 Private IPs:');
    privateIPs.forEach(ip => {
        console.log(`  ${ip.interface}: ${ip.address}`);
    });
    
    // Try to get public IP from external service
    try {
        console.log('\n🌍 Fetching public IP from external service...');
        const { stdout } = await execAsync('curl -s ifconfig.me');
        console.log(`  Public IP: ${stdout.trim()}`);
    } catch (error) {
        console.log('  Could not fetch public IP from external service');
    }
    
    console.log('\n📋 Recommended API_URL values for ECS:');
    console.log('1. If using public IP: http://<public-ip>:9000');
    console.log('2. If using load balancer: http://<load-balancer-url>:9000');
    console.log('3. If using ECS service discovery: http://<service-name>:9000');
    console.log('4. If using private network: http://<private-ip>:9000');
    
    console.log('\n💡 Set this as BUILDER_API_URL environment variable in your ECS task definition');
}

getNetworkInfo().catch(console.error);














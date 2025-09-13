const express = require('express')
const router = express.Router()

// GET /api/logs/:deploymentId - Get deployment logs
router.get('/:deploymentId', async (req, res) => {
  try {
    const { clickHouseClient } = req.app.locals
    const { deploymentId } = req.params
    const { limit = 1000, offset = 0 } = req.query

    const logs = await clickHouseClient.query({
      query: `
        SELECT event_id, deployment_id, log, timestamp 
        FROM log_events 
        WHERE deployment_id = {deployment_id:String}
        ORDER BY timestamp ASC
        LIMIT {limit:UInt32}
        OFFSET {offset:UInt32}
      `,
      query_params: {
        deployment_id: deploymentId,
        limit: parseInt(limit),
        offset: parseInt(offset)
      },
      format: 'JSONEachRow'
    })

    const rawLogs = await logs.json()

    res.json({ 
      status: 'success',
      data: { 
        logs: rawLogs,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: rawLogs.length
        }
      }
    })
  } catch (error) {
    console.error('Error fetching logs:', error)
    res.status(500).json({ error: 'Failed to fetch logs' })
  }
})

// GET /api/logs/:deploymentId/stream - Get real-time log stream info
router.get('/:deploymentId/stream', async (req, res) => {
  try {
    const { deploymentId } = req.params

    // Return WebSocket connection info for real-time logs
    res.json({ 
      status: 'success',
      data: { 
        websocketUrl: `ws://localhost:9002`,
        channel: `container-logs:${deploymentId}`,
        instructions: {
          connect: `Connect to WebSocket and join channel 'container-logs:${deploymentId}'`,
          message_format: 'JSON with fields: log, timestamp, deployment_id'
        }
      }
    })
  } catch (error) {
    console.error('Error getting stream info:', error)
    res.status(500).json({ error: 'Failed to get stream info' })
  }
})

// DELETE /api/logs/:deploymentId - Clear deployment logs
router.delete('/:deploymentId', async (req, res) => {
  try {
    const { clickHouseClient } = req.app.locals
    const { deploymentId } = req.params

    await clickHouseClient.command({
      query: `
        ALTER TABLE log_events 
        DELETE WHERE deployment_id = {deployment_id:String}
      `,
      query_params: {
        deployment_id: deploymentId
      }
    })

    res.json({ 
      status: 'success',
      message: 'Logs cleared successfully'
    })
  } catch (error) {
    console.error('Error clearing logs:', error)
    res.status(500).json({ error: 'Failed to clear logs' })
  }
})

module.exports = router


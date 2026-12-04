local audio = hs.audiodevice

local micMuted = false
local savedInputVolumes = {}
local micMenu = nil

local function applyMicMute(device)
    local uid = device:uid()
    if micMuted then
        if not device:setInputMuted(true) then
            savedInputVolumes[uid] = savedInputVolumes[uid] or device:inputVolume()
            device:setInputVolume(0)
        end
    else
        device:setInputMuted(false)
        if savedInputVolumes[uid] then
            device:setInputVolume(savedInputVolumes[uid])
            savedInputVolumes[uid] = nil
        end
    end
end

local function applyMicMuteToAll()
    for _, device in ipairs(audio.allInputDevices()) do
        applyMicMute(device)
    end
end

local function showMicState()
    if micMuted then
        if not micMenu then
            micMenu = hs.menubar.new()
            micMenu:setClickCallback(function() toggleMicMute() end)
        end
        micMenu:setTitle("MIC OFF")
    elseif micMenu then
        micMenu:delete()
        micMenu = nil
    end
end

function toggleMicMute()
    micMuted = not micMuted
    applyMicMuteToAll()
    showMicState()
    hs.alert.closeAll()
    hs.alert.show(micMuted and "Mic muted" or "Mic live", 0.8)
end

local function selectExternalMic()
    local mic = audio.findInputByName("USB PnP Audio Device")
    local current = audio.defaultInputDevice()
    if mic and (not current or current:uid() ~= mic:uid()) then
        mic:setDefaultInputDevice()
    end
end

audio.watcher.setCallback(function(event)
    if event == "dev#" then
        hs.timer.doAfter(1, function()
            selectExternalMic()
            applyMicMuteToAll()
        end)
    end
end)

audio.watcher.start()
selectExternalMic()

hs.hotkey.bind({}, "f13", toggleMicMute)
hs.urlevent.bind("toggleMic", toggleMicMute)